import { rename, rm, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import type { Writable } from 'node:stream';
import {
  assessCliCompat,
  cliCompatNotice,
  type CliCompat,
} from '../cli-compat.js';
import { compareText } from '../compare-text.js';
import type { RunContext } from '../context.js';
import { detectProject, type DetectionResult } from '../detect/index.js';
import { findExistingAgentFiles } from '../detect/existing-agents.js';
import { readPackageJson } from '../detect/packages.js';
import { findGitRoot } from '../detect/workspace.js';
import { AgentInitError } from '../errors.js';
import { CANCELLED, SUCCESS } from '../exit-codes.js';
import { applyChanges, type ApplyReportEntry } from '../io/apply.js';
import {
  computeChanges,
  readUserOwnedBlocks,
  sharedFilesWithOutsideH1,
  type Change,
} from '../io/changes.js';
import {
  MANIFEST_PATH,
  serializeManifest,
  withPreservedExtras,
  type Manifest,
} from '../io/manifest.js';
import { languageFamily } from '../language-family.js';
import { buildPlan } from '../plan/build-plan.js';
import { ALWAYS_ON_TOKEN_LIMIT } from '../plan/tokens.js';
import type { Plan, PlanWarning } from '../plan/types.js';
import type { Registry } from '../registry/load.js';
import {
  formatRuleUpdates,
  type FragmentChange,
} from '../registry/fragment-changes.js';
import type { ProjectFacts, ResolvedSelection, Selection } from '../registry/resolve.js';
import type { AgentTarget, Language, ProjectProfile } from '../types.js';
import { underRail } from '../ui/brand.js';
import {
  formatRegistryNotice,
  formatSetupNotice,
  formatWarning,
  type SetupNotice,
} from '../ui/format.js';
import type { Logger } from '../ui/logger.js';
import {
  existingNextSteps,
  formatGreenfieldNextSteps,
  formatNextSteps,
  greenfieldNextSteps,
} from '../ui/next-steps.js';
import { paintFileTree } from '../ui/paint.js';
import { createClackPrompter, type PromptSpinner, type Prompter } from '../ui/prompter.js';
import {
  formatAgentReport,
  formatDiffs,
  formatFileTree,
  formatTokenLine,
  resolveReportTarget,
  type ReportEntry,
  type ReportFile,
} from '../ui/report.js';
import { selectionOrigins } from '../ui/defaults.js';
import {
  draftWithSavedSelections,
  pruneExcluded,
  pruneRegistryIds,
  type SavedSelections,
} from '../ui/saved-selection.js';
import type { Theme } from '../ui/theme.js';
import { resolveWithConflicts } from './resolve-conflicts.js';
import {
  countResolvedTeamFragments,
  teamFragmentsLine,
} from './load-project-registry.js';
import pkg from '../../package.json' with { type: 'json' };

export interface SyncOptions {
  readonly prompter?: Prompter;
  readonly stdout?: Writable;
  readonly now?: Date;
  /** Fixed backup folder suffix for tests (see `ApplyOptions.backupSuffix`). */
  readonly backupSuffix?: string;
  /** When true before rename, temps are removed and the project is unchanged. */
  readonly shouldStop?: () => boolean;
  /** True while temp files exist and the process must not exit yet. */
  readonly onAtomicWrite?: (active: boolean) => void;
}

/**
 * Framework and library ids fresh detection suggests on this re-sync, before
 * `excluded` is applied. `setupFromSaved` unions these with saved ids, so a
 * transform that decides what is "selected" must count them too.
 */
export interface DetectedSelectionIds {
  readonly frameworks: readonly string[];
  readonly libraries: readonly string[];
}

/** Mutate saved selections before the non-interactive re-sync (identity, add, remove). */
export type SelectionsTransform = (
  saved: SavedSelections,
  detected: DetectedSelectionIds,
) => SavedSelections;

export interface Setup {
  readonly selection: Selection;
  readonly agents: readonly AgentTarget[];
  readonly notices: readonly SetupNotice[];
  readonly excluded: readonly string[];
  /**
   * Ids dropped from `excluded` or sticky selection because they left the
   * registry (team file deleted / invalid, or a bundled id retired).
   */
  readonly excludedNotices: readonly string[];
  /** Include slash-command workflow FileOps. */
  readonly workflows: boolean;
  /** Inline always-on core into `.github/copilot-instructions.md`. */
  readonly copilotInline: boolean;
}

export interface PreparedWrite {
  readonly profile: ProjectProfile;
  readonly resolved: ResolvedSelection;
  readonly plan: Plan;
  readonly changes: readonly Change[];
}

export type SyncResult =
  | {
      readonly kind: 'up-to-date';
      readonly plan: Plan;
      readonly report: readonly [];
      readonly notices: readonly string[];
      readonly profile: ProjectProfile;
      readonly resolved: ResolvedSelection;
      readonly excluded: readonly string[];
      readonly workflows: boolean;
      readonly copilotInline: boolean;
    }
  | {
      readonly kind: 'applied';
      readonly plan: Plan;
      readonly report: readonly ApplyReportEntry[];
      readonly notices: readonly string[];
      readonly profile: ProjectProfile;
      readonly resolved: ResolvedSelection;
      readonly excluded: readonly string[];
      readonly workflows: boolean;
      readonly copilotInline: boolean;
    };

const UP_TO_DATE = 'Already up to date.';
const RULES_WRITTEN = 'Rules written.';
const DONE = 'Done.';
const WROTE_THE_RULES = 'Wrote the rules';

/**
 * Non-interactive re-sync from a saved manifest. Used by `init --yes` (identity
 * transform), and by `update` / `add` / `remove <id>` with their own transforms.
 * Never prompts: conflict defaults match `--yes`; `--force` still backs up.
 */
export async function syncFromManifest(
  ctx: RunContext,
  logger: Logger,
  registry: Registry,
  manifest: Manifest,
  transform: SelectionsTransform,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const prompts = prompterFor(options, logger.theme);
  const spin = canSpin(ctx, options.stdout);
  const root = ctx.cwd;

  const reading = spin ? startSpin(prompts, 'Reading the project') : undefined;
  let detection: DetectionResult;
  try {
    detection = detectForSync(root, registry, manifest);
    reading?.stop('Read the project');
  } catch (error) {
    stopSpin(reading, error, 'Could not read the project');
    throw error;
  }

  const compat = assessCliCompat(pkg.version, manifest.cliVersion);
  enforceWriteCompat(ctx, logger, compat);

  const saved = transform(asSavedSelections(manifest.selections), detectedSelectionIds(detection));
  const setup = setupFromSaved(ctx, detection, saved, registry);
  const prepared = await prepareWrite(root, registry, detection, setup, manifest, ctx, prompts);
  const notices = noticeLines(registry, detection, prepared.resolved, setup.notices, {
    legacyWarnings: 'include',
    excludedNotices: setup.excludedNotices,
    compat,
  });

  if (!hasWork(prepared.changes)) {
    // No file changes, but `remove <id>` of a detected-only id, `add` of an
    // excluded id, or a fragment-only version bump still changes the manifest.
    if (!ctx.dryRun) {
      await persistManifestOnly(root, manifest, prepared, setup, options);
    }
    return {
      kind: 'up-to-date',
      plan: prepared.plan,
      report: [],
      notices,
      profile: prepared.profile,
      resolved: prepared.resolved,
      excluded: setup.excluded,
      workflows: setup.workflows,
      copilotInline: setup.copilotInline,
    };
  }

  const report = await runApply({
    ctx,
    logger,
    options,
    root,
    prepared,
    previous: manifest,
    excluded: setup.excluded,
    workflows: setup.workflows,
    copilotInline: setup.copilotInline,
    prompts,
    spin,
    // Lifecycle callers never prompt; conflict defaults match `--yes`.
    yes: true,
  });

  return {
    kind: 'applied',
    plan: prepared.plan,
    report,
    notices,
    profile: prepared.profile,
    resolved: prepared.resolved,
    excluded: setup.excluded,
    workflows: setup.workflows,
    copilotInline: setup.copilotInline,
  };
}

export interface SyncReportExtras {
  /**
   * When set (including `[]`), TTY may show "Rule updates" and `--json`
   * includes `fragmentChanges`. Omitted by `init`.
   */
  readonly fragmentChanges?: readonly FragmentChange[];
}

/** Print the shared TTY / `--json` report for a sync result. */
export function emitSyncReport(
  ctx: RunContext,
  logger: Logger,
  options: SyncOptions,
  result: SyncResult,
  extras: SyncReportExtras = {},
): number {
  const fragmentChanges = extras.fragmentChanges;
  const listed = fragmentChanges ?? [];
  if (result.kind === 'up-to-date' && listed.length === 0) {
    return reportUpToDate(ctx, logger, options, result.plan, result.notices, fragmentChanges);
  }

  const greenfieldSteps =
    result.profile.mode === 'greenfield' ? greenfieldNextSteps(result.profile.frameworks) : [];
  return reportApplied(ctx, logger, options, {
    plan: result.plan,
    report: result.report,
    notices: result.notices,
    greenfieldSteps,
    agents: result.profile.agents,
    workflows: result.workflows
      ? result.resolved.workflows.map((workflow) => ({
          id: workflow.meta.id,
          order: workflow.meta.order,
        }))
      : [],
    mode: result.profile.mode,
    fragmentChanges,
    teamFragments: countResolvedTeamFragments(result.resolved, result.workflows),
  });
}

export function detectedSelectionIds(detection: DetectionResult): DetectedSelectionIds {
  if (detection.mode === 'greenfield') return { frameworks: [], libraries: [] };
  return { frameworks: detection.draft.frameworks, libraries: detection.draft.libraries };
}

/**
 * Rewrite only the manifest when selections or fragment versions changed and
 * no generated file did. File entries are kept as they are. The running CLI
 * version is ignored when comparing, so an up-to-date re-sync under a newer CLI
 * does not rewrite the manifest just to bump `cliVersion`.
 */
async function persistManifestOnly(
  root: string,
  previous: Manifest,
  prepared: PreparedWrite,
  setup: Setup,
  options: SyncOptions,
): Promise<void> {
  const body = withPreservedExtras(
    manifestBody(prepared.profile, prepared.resolved, setup.excluded, setup.workflows, setup.copilotInline),
    previous,
  );
  const next: Manifest = { ...body, files: previous.files };
  const unchanged =
    serializeManifest({ ...next, cliVersion: previous.cliVersion }) === serializeManifest(previous);
  if (unchanged) return;

  const absolute = path.join(root, MANIFEST_PATH);
  const tmp = path.join(path.dirname(absolute), `.agentinit-manifest-${String(process.pid)}.tmp`);
  options.onAtomicWrite?.(true);
  try {
    await writeFile(tmp, serializeManifest(next), 'utf8');
    if (options.shouldStop?.() === true) {
      throw new AgentInitError('Interrupted.', { exitCode: CANCELLED });
    }
    await rename(tmp, absolute);
  } catch (error) {
    try {
      await rm(tmp, { force: true });
    } catch {
      // The original error is the one the caller needs.
    }
    throw error;
  } finally {
    options.onAtomicWrite?.(false);
  }
}

export function asSavedSelections(selections: Manifest['selections']): SavedSelections {
  return {
    language: selections.language,
    frameworks: selections.frameworks,
    libraries: selections.libraries,
    architecture: selections.architecture,
    agents: selections.agents,
    excluded: selections.excluded,
    workflows: selections.workflows,
    copilotInline: selections.copilotInline,
  };
}

/**
 * Build a setup from saved (possibly transformed) selections and fresh detection.
 * Frameworks/libraries are detection ∪ saved (minus excluded): newly detected ids
 * still join, and saved ids stay even when detection no longer suggests them
 * (package removed, out of range, or `add --force` without the package). Drop a
 * sticky id with Customize, `remove <id>`, or by excluding it. PRD §3.4 / §6.6.
 */
export function setupFromSaved(
  ctx: RunContext,
  detection: DetectionResult,
  saved: SavedSelections,
  registry: Registry,
): Setup {
  const { excluded, excludedNotices } = resolveExcluded(saved.excluded, registry);
  const frameworksPruned = pruneRegistryIds(saved.frameworks, registry);
  const librariesPruned = pruneRegistryIds(saved.libraries, registry);
  const pruneNotices = [
    ...excludedNotices,
    ...frameworksPruned.dropped.map(droppedSelectedNotice),
    ...librariesPruned.dropped.map(droppedSelectedNotice),
  ];
  const excludedSet = new Set(excluded);
  const workflows = resolveWorkflows(ctx, saved.workflows);
  const copilotInline = resolveCopilotInline(ctx, saved.copilotInline);
  if (detection.mode === 'greenfield') {
    return {
      selection: {
        language: saved.language,
        architecture: saved.architecture,
        frameworks: frameworksPruned.kept,
        libraries: librariesPruned.kept,
        // Saved greenfield choices re-sync as detected so conflictsWith stays silent.
        origin: selectionOrigins({
          language: saved.language,
          architecture: saved.architecture,
          frameworks: frameworksPruned.kept,
          libraries: librariesPruned.kept,
        }),
      },
      agents: ctx.agents ?? [...saved.agents],
      notices: [],
      excluded,
      excludedNotices: pruneNotices,
      workflows,
      copilotInline,
    };
  }

  const draft = draftWithSavedSelections(detection.draft, { ...saved, excluded });
  const frameworks = mergeSelectionIds(draft.frameworks, frameworksPruned.kept, excludedSet);
  const libraries = mergeSelectionIds(draft.libraries, librariesPruned.kept, excludedSet);
  const agents = agentOverride(ctx, saved) ?? [...saved.agents];
  const notices: SetupNotice[] = [];
  if (languageFamily(saved.language) !== languageFamily(draft.language)) {
    notices.push({ kind: 'language-changed', from: saved.language, to: draft.language });
  }
  // draftWithSavedSelections raises architecture confidence, so keep origins detected
  // (same as nonInteractiveSelection after a saved merge — PRD §3.5).
  return {
    selection: {
      language: draft.language,
      architecture: draft.architecture.id,
      frameworks,
      libraries,
      origin: selectionOrigins({
        language: draft.language,
        architecture: draft.architecture.id,
        frameworks,
        libraries,
      }),
    },
    agents: [...agents],
    notices,
    excluded,
    excludedNotices: pruneNotices,
    workflows,
    copilotInline,
  };
}

function droppedSelectedNotice(id: string): string {
  return `Dropped selected fragment "${id}" — it is no longer in the registry.`;
}

/**
 * Union detection and saved fragment ids, drop excluded, sort. Shared by
 * `setupFromSaved` so lifecycle re-sync keeps sticky selections (PRD §3.4).
 */
export function mergeSelectionIds(
  detected: readonly string[],
  saved: readonly string[],
  excluded: ReadonlySet<string>,
): string[] {
  const merged = new Set<string>();
  for (const id of detected) {
    if (!excluded.has(id)) merged.add(id);
  }
  for (const id of saved) {
    if (!excluded.has(id)) merged.add(id);
  }
  return [...merged].sort(compareText);
}

/** Identity setup from a manifest; used by interactive init's up-to-date shortcut. */
export function setupFromManifest(
  ctx: RunContext,
  detection: DetectionResult,
  manifest: Manifest,
  registry: Registry,
): Setup {
  return setupFromSaved(ctx, detection, asSavedSelections(manifest.selections), registry);
}

export async function prepareWrite(
  root: string,
  registry: Registry,
  detection: DetectionResult,
  setup: Setup,
  manifest: Manifest | null,
  ctx: RunContext,
  prompts: () => Prompter,
): Promise<PreparedWrite> {
  const profile = profileFor(root, detection, setup);
  const resolved = await resolveWithConflicts(
    registry,
    setup.selection,
    factsFor(detection),
    ctx.isInteractive,
    prompts,
  );
  const plan = await planForDisk(root, profile, resolved, setup.workflows, setup.copilotInline);
  const changes = await computeChanges(root, plan, manifest);
  return { profile, resolved, plan, changes };
}

export async function applyPreparedWrite(input: {
  readonly ctx: RunContext;
  readonly logger: Logger;
  readonly options: SyncOptions;
  readonly root: string;
  readonly prepared: PreparedWrite;
  readonly previous: Manifest | null;
  readonly excluded: readonly string[];
  readonly workflows: boolean;
  readonly copilotInline: boolean;
  readonly notices: readonly string[];
  readonly greenfieldSteps: readonly string[];
  readonly prompts: () => Prompter;
  readonly spin: boolean;
}): Promise<number> {
  const { ctx, logger, options, prepared, workflows, copilotInline, notices, greenfieldSteps } =
    input;
  const report = await runApply({
    ctx,
    logger,
    options,
    root: input.root,
    prepared,
    previous: input.previous,
    excluded: input.excluded,
    workflows,
    copilotInline,
    prompts: input.prompts,
    spin: input.spin,
    yes: ctx.yes,
  });
  const { profile, resolved, plan } = prepared;
  return reportApplied(ctx, logger, options, {
    plan,
    report,
    notices,
    greenfieldSteps,
    agents: profile.agents,
    workflows: workflows
      ? resolved.workflows.map((workflow) => ({
          id: workflow.meta.id,
          order: workflow.meta.order,
        }))
      : [],
    mode: profile.mode,
    fragmentChanges: undefined,
    teamFragments: countResolvedTeamFragments(resolved, workflows),
  });
}

async function runApply(input: {
  readonly ctx: RunContext;
  readonly logger?: Logger;
  readonly options: SyncOptions;
  readonly root: string;
  readonly prepared: PreparedWrite;
  readonly previous: Manifest | null;
  readonly excluded: readonly string[];
  readonly workflows: boolean;
  readonly copilotInline: boolean;
  readonly prompts: () => Prompter;
  readonly spin: boolean;
  readonly yes: boolean;
}): Promise<readonly ApplyReportEntry[]> {
  const {
    ctx,
    logger,
    options,
    root,
    prepared,
    previous,
    excluded,
    workflows,
    copilotInline,
    prompts,
    spin,
    yes,
  } = input;
  const { profile, resolved, changes } = prepared;
  const hadConflicts = needsConflictPrompt(changes);
  const writing = spin && !hadConflicts
    ? startSpin(prompts, ctx.dryRun ? 'Previewing changes' : 'Writing rules')
    : undefined;
  let applied;
  try {
    applied = await applyChanges(root, changes, {
      now: options.now ?? new Date(),
      ...(options.backupSuffix === undefined ? {} : { backupSuffix: options.backupSuffix }),
      manifest: withPreservedExtras(
        manifestBody(profile, resolved, excluded, workflows, copilotInline),
        previous,
      ),
      ...(previous === null ? {} : { previousFiles: previous.files }),
      yes,
      force: ctx.force,
      dryRun: ctx.dryRun,
      ...(!yes && !ctx.force ? { prompter: prompts() } : {}),
      ...(options.shouldStop === undefined ? {} : { shouldStop: options.shouldStop }),
      ...(options.onAtomicWrite === undefined ? {} : { onAtomicWrite: options.onAtomicWrite }),
    });
  } catch (error) {
    stopSpin(writing, error, ctx.dryRun ? 'Could not preview the changes' : 'Could not write the rules');
    throw error;
  }
  if (writing !== undefined) {
    writing.stop(ctx.dryRun ? 'Previewed the changes' : WROTE_THE_RULES);
  } else if (hadConflicts && !ctx.dryRun && ctx.isInteractive && logger?.presented === true) {
    // No spinner (conflicts own the terminal, or tests capture stdout); match the success line.
    logger.success(WROTE_THE_RULES);
  }
  return applied.report;
}

export function detectForSync(root: string, registry: Registry, manifest: Manifest | null): DetectionResult {
  if (manifest?.mode === 'greenfield' && readPackageJson(root) === null) {
    return {
      mode: 'greenfield',
      gitRoot: findGitRoot(root),
      existingAgentFiles: findExistingAgentFiles(root),
    };
  }
  return detectProject(root, registry);
}

export function resolveExcluded(
  previous: readonly string[],
  registry: Registry,
): { readonly excluded: string[]; readonly excludedNotices: string[] } {
  const { excluded, dropped } = pruneExcluded(previous, registry);
  return {
    excluded,
    excludedNotices: dropped.map(
      (id) => `Dropped excluded fragment "${id}" — it is no longer in the registry.`,
    ),
  };
}

export function resolveWorkflows(ctx: RunContext, saved: boolean): boolean {
  if (ctx.noWorkflows) return false;
  return saved;
}

/** CLI flag wins when set; otherwise keep the saved (or default) value. */
export function resolveCopilotInline(ctx: RunContext, saved: boolean): boolean {
  if (ctx.copilotInline !== undefined) return ctx.copilotInline;
  return saved;
}

export function profileFor(root: string, detection: DetectionResult, setup: Setup): ProjectProfile {
  const language = asLanguage(setup.selection.language);
  const agents = [...setup.agents];
  if (detection.mode === 'greenfield') {
    return {
      root,
      mode: 'greenfield',
      name: null,
      packageManager: null,
      // No source tree yet. `src/` matches the recommended feature-based root
      // and the `{{src}}` prefix in architecture maps.
      srcDir: 'src',
      language,
      allowJs: false,
      checkJs: false,
      moduleSystem: null,
      packages: {},
      scripts: {},
      frameworks: [...setup.selection.frameworks],
      libraries: [...setup.selection.libraries],
      architecture: { id: setup.selection.architecture, confidence: 1 },
      folders: [],
      conventions: {},
      agents,
      existingAgentFiles: [...detection.existingAgentFiles],
      isMonorepo: false,
    };
  }

  const draft = detection.draft;
  return {
    root: draft.root,
    mode: 'existing',
    name: draft.name,
    packageManager: draft.packageManager,
    srcDir: draft.srcDir,
    language,
    allowJs: draft.allowJs,
    checkJs: draft.checkJs,
    moduleSystem: draft.moduleSystem,
    packages: draft.packages,
    scripts: draft.scripts,
    frameworks: [...setup.selection.frameworks],
    libraries: [...setup.selection.libraries],
    architecture: { id: setup.selection.architecture, confidence: draft.architecture.confidence },
    folders: draft.folders,
    conventions: draft.conventions,
    agents,
    existingAgentFiles: draft.existingAgentFiles,
    isMonorepo: draft.isMonorepo,
  };
}

export function factsFor(detection: DetectionResult): ProjectFacts {
  if (detection.mode === 'greenfield') return { packages: {}, files: [] };
  const packages: Record<string, string | null> = { ...detection.draft.packages };
  return { packages, files: [] };
}

export function manifestBody(
  profile: ProjectProfile,
  resolved: ResolvedSelection,
  excluded: readonly string[],
  workflows: boolean,
  copilotInline: boolean,
): Omit<Manifest, 'files'> {
  const resolvedIds = new Set(resolved.fragments.map((fragment) => fragment.meta.id));
  return {
    cliVersion: pkg.version,
    mode: profile.mode,
    selections: {
      language: profile.language,
      frameworks: profile.frameworks.filter((id) => resolvedIds.has(id)),
      libraries: profile.libraries.filter((id) => resolvedIds.has(id)),
      architecture: profile.architecture.id,
      agents: [...profile.agents],
      excluded: [...excluded],
      workflows,
      copilotInline,
    },
    fragments: fragmentVersions(resolved),
  };
}

export function hasWork(changes: readonly Change[]): boolean {
  return changes.some((change) => change.kind !== 'unchanged');
}

export function noticeLines(
  registry: Registry,
  detection: DetectionResult,
  resolved: ResolvedSelection,
  setupNotices: readonly SetupNotice[],
  options: {
    readonly legacyWarnings: 'include' | 'omit';
    readonly excludedNotices?: readonly string[];
    readonly compat?: CliCompat;
  } = { legacyWarnings: 'include' },
): string[] {
  const lines: string[] = [];
  const versionNotice = options.compat === undefined ? undefined : cliCompatNotice(options.compat);
  if (versionNotice !== undefined) lines.push(versionNotice);
  if (detection.mode === 'existing') {
    for (const notice of detection.notices) lines.push(formatRegistryNotice(notice, registry));
    for (const warning of detection.warnings) {
      if (options.legacyWarnings === 'omit' && warning.kind === 'legacy-agent-file') continue;
      lines.push(formatWarning(warning));
    }
  }
  for (const notice of resolved.notices) lines.push(formatRegistryNotice(notice, registry));
  for (const notice of setupNotices) lines.push(formatSetupNotice(notice, registry));
  for (const notice of options.excludedNotices ?? []) lines.push(notice);
  return unique(lines);
}

/** Older major/minor exits 1 unless `--force`; patch-behind and invalid only warn. */
export function enforceWriteCompat(ctx: RunContext, logger: Logger, compat: CliCompat | undefined): void {
  if (compat?.kind !== 'behind') return;
  if (ctx.force) return;
  // Still emit the version notice before exiting so mixed-version CI logs stay consistent.
  logger.warn(compat.notice);
  throw new AgentInitError(compat.message);
}

export function reportUpToDate(
  ctx: RunContext,
  logger: Logger,
  options: SyncOptions,
  plan: Plan,
  notices: readonly string[],
  fragmentChanges?: readonly FragmentChange[],
): number {
  if (ctx.json) {
    writeStdout(
      options,
      `${JSON.stringify(reportPayload(ctx, plan, [], notices, [], fragmentChanges), null, 2)}\n`,
    );
    return SUCCESS;
  }
  for (const notice of notices) logger.warn(notice);
  logger.close(UP_TO_DATE);
  return SUCCESS;
}

export function reportPayload(
  ctx: RunContext,
  plan: Plan,
  files: readonly ReportFile[],
  notices: readonly string[],
  nextSteps: readonly string[],
  fragmentChanges?: readonly FragmentChange[],
): {
  upToDate: boolean;
  dryRun: boolean;
  alwaysOnTokens: number;
  warnings: readonly PlanWarning[];
  notices: readonly string[];
  nextSteps: readonly string[];
  files: readonly ReportFile[];
  fragmentChanges?: readonly FragmentChange[];
} {
  const payload = {
    upToDate: !files.some((file) => file.action !== 'unchanged'),
    dryRun: ctx.dryRun,
    alwaysOnTokens: plan.alwaysOnTokens,
    warnings: plan.warnings,
    notices,
    nextSteps,
    files,
  };
  if (fragmentChanges === undefined) return payload;
  return { ...payload, fragmentChanges };
}

export function prompterFor(options: SyncOptions, theme: Theme): () => Prompter {
  let current = options.prompter;
  return () => {
    // Match logger.theme (injected stdout), not process.stdout alone.
    current ??= createClackPrompter(theme);
    return current;
  };
}

/**
 * Clack's spinner writes to the real terminal, not the injected stream.
 * A captured TTY in tests must not start it.
 */
export function canSpin(ctx: RunContext, stdout: SyncOptions['stdout']): boolean {
  return ctx.isInteractive && !ctx.json && stdout === process.stdout;
}

export function startSpin(prompts: () => Prompter, message: string): PromptSpinner {
  const spinner = prompts().spinner();
  spinner.start(message);
  return spinner;
}

export function stopSpin(spinner: PromptSpinner | undefined, error: unknown, failure: string): void {
  if (spinner === undefined) return;
  if (error instanceof AgentInitError && error.exitCode === CANCELLED) {
    spinner.cancel('Interrupted.');
    return;
  }
  spinner.error(failure);
}

function agentOverride(
  ctx: RunContext,
  saved: SavedSelections | undefined,
): readonly AgentTarget[] | undefined {
  if (ctx.agents !== undefined) return ctx.agents;
  return saved?.agents;
}

async function planForDisk(
  root: string,
  profile: ProjectProfile,
  resolved: ResolvedSelection,
  workflows: boolean,
  copilotInline: boolean,
): Promise<Plan> {
  const omitBlockH1 = await sharedFilesWithOutsideH1(root);
  const userOwnedBlocks = await readUserOwnedBlocks(root);
  return buildPlan(profile, resolved, {
    includeWorkflows: workflows,
    copilotInline,
    ...(omitBlockH1.size > 0 ? { omitBlockH1 } : {}),
    ...(userOwnedBlocks.size > 0 ? { userOwnedBlocks } : {}),
  });
}

/** Current registry versions for the resolved set (manifest `fragments` shape). */
export function fragmentVersions(resolved: ResolvedSelection): Record<string, string> {
  const versions: Record<string, string> = {};
  for (const fragment of resolved.fragments) {
    versions[fragment.meta.id] = fragment.meta.version;
  }
  return versions;
}

function needsConflictPrompt(changes: readonly Change[]): boolean {
  for (const change of changes) {
    if (change.kind === 'conflict-unmanaged' || change.kind === 'conflict-edited') return true;
  }
  return false;
}

function unique(lines: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of lines) {
    if (seen.has(line)) continue;
    seen.add(line);
    result.push(line);
  }
  return result;
}

interface AppliedReportInput {
  readonly plan: Plan;
  readonly report: readonly ApplyReportEntry[];
  readonly notices: readonly string[];
  readonly greenfieldSteps: readonly string[];
  readonly agents: readonly AgentTarget[];
  readonly workflows: readonly { readonly id: string; readonly order: number }[];
  readonly mode: ProjectProfile['mode'];
  /** `undefined` omits the field from `--json` (init). */
  readonly fragmentChanges: readonly FragmentChange[] | undefined;
  readonly teamFragments: number;
}

function reportApplied(
  ctx: RunContext,
  logger: Logger,
  options: SyncOptions,
  input: AppliedReportInput,
): number {
  const {
    plan,
    report,
    notices,
    greenfieldSteps,
    agents,
    workflows,
    mode,
    fragmentChanges,
    teamFragments,
  } = input;
  const listed = fragmentChanges ?? [];
  const files = report.map(reportFile);
  const hasFileWork = files.some((file) => file.action !== 'unchanged');
  if (ctx.json) {
    writeStdout(
      options,
      `${JSON.stringify(
        reportPayload(ctx, plan, files, notices, greenfieldSteps, fragmentChanges),
        null,
        2,
      )}\n`,
    );
    return SUCCESS;
  }

  if (logger.theme.tty) {
    printTtyReport(
      ctx,
      logger,
      plan,
      report,
      notices,
      greenfieldSteps,
      agents,
      workflows,
      mode,
      listed,
      teamFragments,
    );
    return SUCCESS;
  }

  const tree = formatFileTree(files);
  if (tree.length > 0) logger.info(paintFileTree(tree, logger.theme));
  if (hasFileWork || report.length > 0) {
    const over = tokenBudget(plan.warnings);
    const tokens = formatTokenLine(plan.alwaysOnTokens, over);
    if (over === undefined) logger.info(tokens);
    else logger.warn(tokens);
  }
  if (ctx.dryRun) {
    const diffs = formatDiffs(files, logger.theme);
    if (diffs.length > 0) logger.info(diffs);
  }
  for (const notice of notices) logger.warn(notice);
  const teamLine = teamFragmentsLine(teamFragments);
  if (teamLine !== undefined) logger.info(teamLine);
  const ruleUpdates = formatRuleUpdates(listed);
  if (ruleUpdates !== undefined) logger.info(ruleUpdates);
  for (const step of greenfieldSteps) logger.step(step);
  const close = ctx.dryRun
    ? dryRunDone(files)
    : !hasFileWork && listed.length > 0
      ? DONE
      : RULES_WRITTEN;
  logger.close(close, { ttyOnly: true });
  return SUCCESS;
}

function printTtyReport(
  ctx: RunContext,
  logger: Logger,
  plan: Plan,
  report: readonly ApplyReportEntry[],
  notices: readonly string[],
  greenfieldSteps: readonly string[],
  agents: readonly AgentTarget[],
  workflows: readonly { readonly id: string; readonly order: number }[],
  mode: ProjectProfile['mode'],
  fragmentChanges: readonly FragmentChange[],
  teamFragments: number,
): void {
  const theme = logger.theme;
  const files = report.map(reportFile);
  const hasFileWork = files.some((file) => file.action !== 'unchanged');
  const blocks: string[] = [];

  // Dry-run and preview keep the full tree; a normal write uses the grouped report.
  // Fragment-only updates skip the empty "Wrote 0 files" heading.
  if (hasFileWork || report.length > 0) {
    if (ctx.dryRun) {
      const tree = formatFileTree(files);
      if (tree.length > 0) blocks.push(paintFileTree(tree, theme));
    } else if (hasFileWork) {
      const entries = reportEntries(report, plan);
      blocks.push(formatAgentReport(entries, theme, { columns: logger.columns }));
    }

    const over = tokenBudget(plan.warnings);
    const tokens = formatTokenLine(plan.alwaysOnTokens, over, {
      theme,
      limit: ALWAYS_ON_TOKEN_LIMIT,
    });
    blocks.push(tokens);

    const teamLine = teamFragmentsLine(teamFragments);
    if (teamLine !== undefined) blocks.push(teamLine);

    if (ctx.dryRun) {
      const diffs = formatDiffs(files, theme);
      if (diffs.length > 0) blocks.push(diffs);
    }
  } else {
    const teamLine = teamFragmentsLine(teamFragments);
    if (teamLine !== undefined) blocks.push(teamLine);
  }

  for (const notice of notices) blocks.push(theme.warn(notice));

  const ruleUpdates = formatRuleUpdates(fragmentChanges);
  if (ruleUpdates !== undefined) blocks.push(ruleUpdates);

  if (mode === 'greenfield' && greenfieldSteps.length > 0) {
    blocks.push(formatGreenfieldNextSteps(greenfieldSteps, theme));
  } else if (mode === 'existing' && hasFileWork) {
    const steps = existingNextSteps(agents, workflows);
    if (steps.length > 0) blocks.push(formatNextSteps(steps, theme));
  }

  if (blocks.length > 0) {
    logger.info(underRail(blocks.join('\n'), theme, logger.columns));
  }
  logger.close(ctx.dryRun ? dryRunDone(files) : DONE, { ttyOnly: true });
}

function dryRunDone(files: readonly ReportFile[]): string {
  const count = files.filter((file) => file.action !== 'unchanged' && file.action !== 'skipped').length;
  return `Dry run · ${String(count)} files would change. Nothing written.`;
}

function reportEntries(report: readonly ApplyReportEntry[], plan: Plan): ReportEntry[] {
  const targetsByPath = new Map<string, AgentTarget | 'shared'>();
  for (const op of plan.ops) targetsByPath.set(op.path, op.target);
  return report.map((entry) => ({
    path: entry.path,
    action: entry.action,
    target: resolveReportTarget(entry.path, targetsByPath),
  }));
}

function reportFile(entry: ApplyReportEntry): ReportFile {
  return { path: entry.path, action: entry.action, diff: entry.diff };
}

function tokenBudget(
  warnings: readonly PlanWarning[],
): { tokens: number; limit: number; domainTokens?: number } | undefined {
  const warning = warnings[0];
  if (warning === undefined) return undefined;
  return {
    tokens: warning.tokens,
    limit: warning.limit,
    ...(warning.domainTokens === undefined ? {} : { domainTokens: warning.domainTokens }),
  };
}

function writeStdout(options: SyncOptions, text: string): void {
  if (options.stdout === undefined) {
    throw new AgentInitError('Cannot write command output.');
  }
  options.stdout.write(text);
}

function asLanguage(value: string): Language {
  if (
    value === 'typescript-strict' ||
    value === 'typescript' ||
    value === 'javascript' ||
    value === 'javascript-jsdoc'
  ) {
    return value;
  }
  throw new AgentInitError(`Unknown language "${value}".`);
}

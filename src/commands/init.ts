import {
  assessCliCompat,
  formatCliVersionNotice,
  type CliCompat,
} from '../cli-compat.js';
import { requireInteractiveOrYes, type RunContext } from '../context.js';
import type { DetectionResult } from '../detect/index.js';
import { NewerUnreadableManifestError } from '../errors.js';
import { SUCCESS } from '../exit-codes.js';
import { applyChanges } from '../io/apply.js';
import { readManifest, type Manifest } from '../io/manifest.js';
import { languageFamily } from '../language-family.js';
import { ALWAYS_ON_TOKEN_LIMIT } from '../plan/tokens.js';
import type { Plan } from '../plan/types.js';
import type { Registry } from '../registry/load.js';
import type { AgentTarget } from '../types.js';
import { underRail } from '../ui/brand.js';
import { confirmGitRoot } from '../ui/git-root.js';
import { isNonInteractiveSetup, nonInteractiveSelection } from '../ui/defaults.js';
import type { SetupNotice } from '../ui/format.js';
import type { Logger } from '../ui/logger.js';
import { greenfieldNextSteps } from '../ui/next-steps.js';
import { paintFileTree } from '../ui/paint.js';
import type { Prompter } from '../ui/prompter.js';
import { formatDiffs, formatFileTree } from '../ui/report.js';
import {
  draftWithSavedSelections,
  formatSelectionChanges,
  selectionsMatchDetection,
  type SavedSelections,
} from '../ui/saved-selection.js';
import { changeExistingSetup, confirmDetected, confirmUpToDate } from '../ui/summary.js';
import { reviewPlan } from '../ui/review.js';
import type { Theme } from '../ui/theme.js';
import { runGreenfieldWizard, type GreenfieldInitial } from '../ui/wizard.js';
import {
  countResolvedTeamFragments,
  loadProjectRegistry,
  logTeamFragmentWarnings,
  requireValidTeamRegistry,
} from './load-project-registry.js';
import {
  applyPreparedWrite,
  asSavedSelections,
  canSpin,
  detectForSync,
  emitSyncReport,
  enforceWriteCompat,
  hasWork,
  manifestBody,
  noticeLines,
  prepareWrite,
  prompterFor,
  reportUpToDate,
  resolveExcluded,
  resolveCopilotInline,
  resolveWorkflows,
  setupFromManifest,
  startSpin,
  stopSpin,
  syncFromManifest,
  type PreparedWrite,
  type Setup,
  type SyncOptions,
} from './sync.js';
import pkg from '../../package.json' with { type: 'json' };

export interface InitOptions extends SyncOptions {
  readonly registryDir?: string;
}

/**
 * detect → resolve → plan → apply.
 * `--dry-run` and an up-to-date tree return before any write, including `.agentinit/`.
 * With a manifest and `--yes`, delegates to the shared lifecycle sync core.
 */
export async function init(ctx: RunContext, logger: Logger, options: InitOptions = {}): Promise<number> {
  requireInteractiveOrYes(ctx);
  const loaded = await loadProjectRegistry({
    projectRoot: ctx.cwd,
    ...(options.registryDir === undefined ? {} : { registryDir: options.registryDir }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
  const registry = requireValidTeamRegistry(loaded);
  logTeamFragmentWarnings(logger, loaded.warnings);
  const prompts = prompterFor(options, logger.theme);
  const spin = canSpin(ctx, options.stdout);

  // Non-interactive re-sync: shared core owns detection, the version guard, and apply.
  if (ctx.yes) {
    let manifest: Manifest | null;
    try {
      manifest = await readManifest(ctx.cwd, pkg.version);
    } catch (error) {
      reportNewerUnreadableManifest(logger, error);
      throw error;
    }
    if (manifest !== null) {
      const result = await syncFromManifest(ctx, logger, registry, manifest, (saved) => saved, options);
      return emitSyncReport(ctx, logger, options, result);
    }
  }

  let settled: Awaited<ReturnType<typeof settleProject>>;
  try {
    settled = await settleProject(ctx, registry, prompts, spin);
  } catch (error) {
    reportNewerUnreadableManifest(logger, error);
    throw error;
  }
  const { root, detection, manifest } = settled;
  const compat = manifest === null ? undefined : assessCliCompat(pkg.version, manifest.cliVersion);
  enforceWriteCompat(ctx, logger, compat);

  if (manifest !== null && canTakeUpToDateShortcut(detection, manifest)) {
    const savedSetup = setupFromManifest(ctx, detection, manifest, registry);
    const savedPrepared = await prepareWrite(root, registry, detection, savedSetup, manifest, ctx, prompts);
    if (!hasWork(savedPrepared.changes)) {
      return handleUpToDateShortcut({
        ctx,
        logger,
        options,
        registry,
        detection,
        manifest,
        prompts,
        root,
        setup: savedSetup,
        prepared: savedPrepared,
        spin,
        compat,
      });
    }
  }

  let setup = await chooseSetup(ctx, registry, detection, manifest, prompts, logger.theme);
  let prepared = await prepareWrite(root, registry, detection, setup, manifest, ctx, prompts);
  // The detection / "What changed" card already shows legacy warnings.
  const shownLegacyOnCard = ctx.isInteractive && detection.mode === 'existing';
  const notices = () =>
    noticeLines(registry, detection, prepared.resolved, setup.notices, {
      legacyWarnings: shownLegacyOnCard ? 'omit' : 'include',
      excludedNotices: setup.excludedNotices,
      ...(compat === undefined ? {} : { compat }),
    });
  const jsonNotices = () =>
    noticeLines(registry, detection, prepared.resolved, setup.notices, {
      legacyWarnings: 'include',
      excludedNotices: setup.excludedNotices,
      ...(compat === undefined ? {} : { compat }),
    });
  const greenfieldSteps = () =>
    prepared.profile.mode === 'greenfield' ? greenfieldNextSteps(prepared.profile.frameworks) : [];

  if (!hasWork(prepared.changes)) {
    return reportUpToDate(ctx, logger, options, prepared.plan, ctx.json ? jsonNotices() : notices());
  }

  if (ctx.isInteractive && !ctx.yes && !ctx.dryRun) {
    const reviewed = await runReviewLoop({
      ctx,
      logger,
      options,
      registry,
      detection,
      manifest,
      prompts,
      root,
      setup,
      prepared,
    });
    setup = reviewed.setup;
    prepared = reviewed.prepared;
    if (reviewed.kind === 'up-to-date') {
      return reportUpToDate(ctx, logger, options, prepared.plan, ctx.json ? jsonNotices() : notices());
    }
  }

  return applyPreparedWrite({
    ctx,
    logger,
    options,
    root,
    prepared,
    previous: manifest,
    excluded: setup.excluded,
    workflows: setup.workflows,
    copilotInline: setup.copilotInline,
    notices: ctx.json ? jsonNotices() : notices(),
    greenfieldSteps: greenfieldSteps(),
    prompts,
    spin,
  });
}

async function handleUpToDateShortcut(input: {
  readonly ctx: RunContext;
  readonly logger: Logger;
  readonly options: InitOptions;
  readonly registry: Registry;
  readonly detection: DetectionResult;
  readonly manifest: Manifest;
  readonly prompts: () => Prompter;
  readonly root: string;
  setup: Setup;
  prepared: PreparedWrite;
  readonly spin: boolean;
  readonly compat: CliCompat | undefined;
}): Promise<number> {
  const { ctx, logger, options, registry, detection, manifest, prompts, root, spin, compat } = input;
  let { setup, prepared } = input;
  const allNotices = () =>
    noticeLines(registry, detection, prepared.resolved, setup.notices, {
      legacyWarnings: 'include',
      excludedNotices: setup.excludedNotices,
      ...(compat === undefined ? {} : { compat }),
    });

  if (!ctx.isInteractive || ctx.yes) {
    return reportUpToDate(ctx, logger, options, prepared.plan, allNotices());
  }

  for (const notice of allNotices()) logger.warn(notice);
  logger.success(formatUpToDateLine(prepared.plan, setup.agents));

  const choice = await confirmUpToDate(prompts());
  if (choice === 'done') {
    // Interactive path already printed the up-to-date line; only JSON still needs a payload.
    if (ctx.json) {
      return reportUpToDate(ctx, logger, options, prepared.plan, allNotices());
    }
    logger.close();
    return SUCCESS;
  }

  setup = await changeSetup(ctx, registry, detection, setup, prompts);
  prepared = await prepareWrite(root, registry, detection, setup, manifest, ctx, prompts);
  const notices = () =>
    noticeLines(registry, detection, prepared.resolved, setup.notices, {
      legacyWarnings: 'omit',
      excludedNotices: setup.excludedNotices,
      ...(compat === undefined ? {} : { compat }),
    });
  const greenfieldSteps = () =>
    prepared.profile.mode === 'greenfield' ? greenfieldNextSteps(prepared.profile.frameworks) : [];

  // Change setup always reaches the review card, even when nothing would write.
  if (!ctx.dryRun) {
    const reviewed = await runReviewLoop({
      ctx,
      logger,
      options,
      registry,
      detection,
      manifest,
      prompts,
      root,
      setup,
      prepared,
    });
    setup = reviewed.setup;
    prepared = reviewed.prepared;
    if (reviewed.kind === 'up-to-date') {
      return reportUpToDate(ctx, logger, options, prepared.plan, notices());
    }
  }

  if (!hasWork(prepared.changes)) {
    return reportUpToDate(ctx, logger, options, prepared.plan, notices());
  }

  return applyPreparedWrite({
    ctx,
    logger,
    options,
    root,
    prepared,
    previous: manifest,
    excluded: setup.excluded,
    workflows: setup.workflows,
    copilotInline: setup.copilotInline,
    notices: notices(),
    greenfieldSteps: greenfieldSteps(),
    prompts,
    spin,
  });
}

function canTakeUpToDateShortcut(detection: DetectionResult, manifest: Manifest): boolean {
  if (detection.mode === 'greenfield') return true;
  return selectionsMatchDetection(
    asSavedSelections(manifest.selections),
    detection.draft,
    manifest.mode === 'greenfield',
  );
}

function formatUpToDateLine(plan: Plan, agents: readonly AgentTarget[]): string {
  const files = plan.ops.length;
  const agentCount = agents.length;
  const fileWord = files === 1 ? 'file' : 'files';
  const agentWord = agentCount === 1 ? 'agent' : 'agents';
  return `Already up to date · ${String(files)} ${fileWord} for ${String(agentCount)} ${agentWord}`;
}

type ReviewLoopResult =
  | { readonly kind: 'write'; readonly setup: Setup; readonly prepared: PreparedWrite }
  | { readonly kind: 'up-to-date'; readonly setup: Setup; readonly prepared: PreparedWrite };

async function runReviewLoop(input: {
  readonly ctx: RunContext;
  readonly logger: Logger;
  readonly options: InitOptions;
  readonly registry: Registry;
  readonly detection: DetectionResult;
  readonly manifest: Manifest | null;
  readonly prompts: () => Prompter;
  readonly root: string;
  setup: Setup;
  prepared: PreparedWrite;
}): Promise<ReviewLoopResult> {
  let { setup, prepared } = input;
  const { ctx, logger, options, registry, detection, manifest, prompts, root } = input;

  for (;;) {
    const teamFragments = countResolvedTeamFragments(prepared.resolved, setup.workflows);
    const choice = await reviewPlan(prompts(), {
      plan: prepared.plan,
      changes: prepared.changes,
      theme: logger.theme,
      tokenLimit: ALWAYS_ON_TOKEN_LIMIT,
      columns: logger.columns,
      ...(teamFragments > 0 ? { teamFragments } : {}),
      ...(setup.copilotInline && setup.agents.includes('copilot')
        ? { copilotInline: true }
        : {}),
    });

    if (choice === 'write') return { kind: 'write', setup, prepared };

    if (choice === 'preview') {
      await previewChanges(root, prepared, setup.copilotInline, options, logger);
      continue;
    }

    setup = await changeSetup(ctx, registry, detection, setup, prompts);
    prepared = await prepareWrite(root, registry, detection, setup, manifest, ctx, prompts);
    if (!hasWork(prepared.changes)) return { kind: 'up-to-date', setup, prepared };
  }
}

async function previewChanges(
  root: string,
  prepared: PreparedWrite,
  copilotInline: boolean,
  options: InitOptions,
  logger: Logger,
): Promise<void> {
  const { profile, resolved, changes } = prepared;
  const conflictPaths = new Set(
    changes
      .filter((change) => change.kind === 'conflict-unmanaged' || change.kind === 'conflict-edited')
      .map((change) => change.path),
  );
  // `--yes` defaults so conflicts are not prompted; the label replaces the action.
  // Dry-run never writes the manifest; excluded is empty here on purpose.
  const applied = await applyChanges(root, changes, {
    now: options.now ?? new Date(),
    manifest: manifestBody(profile, resolved, [], true, copilotInline),
    yes: true,
    dryRun: true,
  });
  const files = applied.report.map((entry) => ({
    path: entry.path,
    action: conflictPaths.has(entry.path) ? 'you decide next' : entry.action,
    diff: entry.diff,
  }));
  // Same framed dry-run block as printTtyReport: tree + diffs under the rail.
  const blocks: string[] = [];
  const tree = formatFileTree(files);
  if (tree.length > 0) blocks.push(paintFileTree(tree, logger.theme));
  const diffs = formatDiffs(files, logger.theme);
  if (diffs.length > 0) blocks.push(diffs);
  if (blocks.length > 0) {
    logger.info(underRail(blocks.join('\n'), logger.theme, logger.columns));
  }
}

async function changeSetup(
  ctx: RunContext,
  registry: Registry,
  detection: DetectionResult,
  current: Setup,
  prompts: () => Prompter,
): Promise<Setup> {
  if (detection.mode === 'greenfield') {
    const wizard = await runGreenfieldWizard(prompts(), registry, {
      ...(ctx.agents === undefined ? {} : { agents: ctx.agents }),
      initial: {
        language: current.selection.language,
        architecture: current.selection.architecture,
        frameworks: current.selection.frameworks,
        libraries: current.selection.libraries,
        agents: current.agents,
      },
    });
    return {
      ...wizard,
      notices: current.notices,
      excluded: current.excluded,
      excludedNotices: current.excludedNotices,
      workflows: current.workflows,
      copilotInline: current.copilotInline,
    };
  }

  const agents = ctx.agents;
  const changed = await changeExistingSetup(
    prompts(),
    detection.draft,
    registry,
    {
      selection: current.selection,
      agents: current.agents,
      excluded: current.excluded,
      workflows: current.workflows,
      copilotInline: current.copilotInline,
    },
    {
      ...(agents === undefined ? {} : { agents }),
      excluded: current.excluded,
      workflows: current.workflows,
      copilotInline: current.copilotInline,
    },
  );
  return {
    ...changed,
    notices: current.notices,
    excluded: changed.excluded ?? current.excluded,
    excludedNotices: current.excludedNotices,
    workflows: changed.workflows ?? current.workflows,
    copilotInline: changed.copilotInline ?? current.copilotInline,
  };
}

/**
 * A greenfield manifest still has no `package.json` after the first write.
 * Generated files are not ignorable, so `detectProject` would reject the
 * directory. Stay in greenfield until a scaffold adds `package.json`.
 */
async function settleProject(
  ctx: RunContext,
  registry: Registry,
  prompts: () => Prompter,
  spin: boolean,
): Promise<{ root: string; detection: DetectionResult; manifest: Manifest | null }> {
  let root = ctx.cwd;
  const first = await readProject(root, registry, prompts, spin);
  let manifest = first.manifest;
  let detection = first.detection;

  if (
    ctx.isInteractive &&
    !ctx.yes &&
    detection.mode === 'existing' &&
    detection.belowGitRoot &&
    detection.gitRoot !== null
  ) {
    const choice = await confirmGitRoot(prompts(), { cwd: root, gitRoot: detection.gitRoot });
    if (choice === 'use-git-root') {
      root = detection.gitRoot;
      const next = await readProject(root, registry, prompts, spin);
      manifest = next.manifest;
      detection = next.detection;
    }
  }

  return { root, detection, manifest };
}

async function readProject(
  root: string,
  registry: Registry,
  prompts: () => Prompter,
  spin: boolean,
): Promise<{ detection: DetectionResult; manifest: Manifest | null }> {
  const reading = spin ? startSpin(prompts, 'Reading the project') : undefined;
  try {
    const manifest = await readManifest(root, pkg.version);
    const detection = detectForSync(root, registry, manifest);
    reading?.stop('Read the project');
    return { detection, manifest };
  } catch (error) {
    stopSpin(reading, error, 'Could not read the project');
    throw error;
  }
}

async function chooseSetup(
  ctx: RunContext,
  registry: Registry,
  detection: DetectionResult,
  manifest: Manifest | null,
  prompts: () => Prompter,
  theme: Theme,
): Promise<Setup> {
  const previousExcluded = manifest?.selections.excluded ?? [];
  const { excluded: prunedExcluded, excludedNotices } = resolveExcluded(previousExcluded, registry);

  const previousWorkflows = manifest?.selections.workflows ?? true;
  const workflows = resolveWorkflows(ctx, previousWorkflows);
  const previousCopilotInline = manifest?.selections.copilotInline ?? false;
  const copilotInline = resolveCopilotInline(ctx, previousCopilotInline);

  if (detection.mode === 'greenfield') {
    if (ctx.yes) {
      const rejected = nonInteractiveSelection({ kind: 'greenfield' });
      if (!isNonInteractiveSetup(rejected)) throw rejected;
    }
    const initial =
      manifest === null ? undefined : greenfieldInitial(asSavedSelections(manifest.selections));
    // Manifest agents skip the prompt (same as `--agents`); Change setup only preselects.
    const skipAgents = ctx.agents ?? initial?.agents;
    const wizard = await runGreenfieldWizard(prompts(), registry, {
      ...(skipAgents === undefined ? {} : { agents: skipAgents }),
      ...(initial === undefined ? {} : { initial }),
    });
    return {
      ...wizard,
      notices: [],
      excluded: prunedExcluded,
      excludedNotices,
      workflows,
      copilotInline,
    };
  }

  const saved =
    manifest === null
      ? undefined
      : { ...asSavedSelections(manifest.selections), excluded: prunedExcluded };
  const fromGreenfield = manifest?.mode === 'greenfield';
  const draft =
    saved === undefined ? detection.draft : draftWithSavedSelections(detection.draft, saved);
  const agents = agentOverride(ctx, saved);

  if (ctx.yes) {
    const selected = nonInteractiveSelection(
      { kind: 'existing', draft, belowGitRoot: detection.belowGitRoot },
      agents === undefined ? {} : { agents },
    );
    if (!isNonInteractiveSetup(selected)) throw selected;
    const notices: SetupNotice[] = [...selected.notices];
    if (
      saved !== undefined &&
      languageFamily(saved.language) !== languageFamily(draft.language)
    ) {
      notices.push({ kind: 'language-changed', from: saved.language, to: draft.language });
    }
    // `--yes` never changes excluded (PRD §3.5).
    return {
      selection: selected.selection,
      agents: selected.agents,
      notices,
      excluded: prunedExcluded,
      excludedNotices,
      workflows,
      copilotInline,
    };
  }

  const confirmed = await confirmDetected(prompts(), draft, registry, {
    theme,
    notices: detection.notices,
    warnings: detection.warnings,
    excluded: prunedExcluded,
    detectedIds: [...detection.draft.frameworks, ...detection.draft.libraries],
    workflows,
    copilotInline,
    ...(agents === undefined ? {} : { agents }),
    ...(saved === undefined
      ? {}
      : {
          summary: formatSelectionChanges({
            saved,
            draft: detection.draft,
            registry,
            fromGreenfield,
            theme,
          }),
          title: 'What changed',
        }),
  });
  return {
    ...confirmed,
    notices: [],
    excluded: confirmed.excluded ?? prunedExcluded,
    excludedNotices,
    workflows: confirmed.workflows ?? workflows,
    copilotInline: confirmed.copilotInline ?? copilotInline,
  };
}

function agentOverride(
  ctx: RunContext,
  saved: SavedSelections | undefined,
): readonly AgentTarget[] | undefined {
  if (ctx.agents !== undefined) return ctx.agents;
  return saved?.agents;
}

function greenfieldInitial(saved: SavedSelections): GreenfieldInitial {
  return {
    language: saved.language,
    architecture: saved.architecture,
    frameworks: saved.frameworks,
    libraries: saved.libraries,
    agents: saved.agents,
  };
}

function reportNewerUnreadableManifest(logger: Logger, error: unknown): void {
  if (!(error instanceof NewerUnreadableManifestError)) return;
  logger.warn(formatCliVersionNotice(error.manifestVersion, pkg.version));
}

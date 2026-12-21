import type { Writable } from 'node:stream';
import {
  assessCliCompat,
  cliCompatNotice,
  formatCliVersionNotice,
  newerUnreadableManifestDoctorFix,
  newerUnreadableManifestMessage,
} from '../cli-compat.js';
import type { RunContext } from '../context.js';
import { detectProject, type DetectionResult } from '../detect/index.js';
import { findExistingAgentFiles, findLegacyFiles } from '../detect/existing-agents.js';
import { readPackageJson, resolveVersions } from '../detect/packages.js';
import { findGitRoot } from '../detect/workspace.js';
import {
  checkTeamFragments,
  collectDoctorIssues,
  countBySeverity,
  doctorChecklist,
  doctorReport,
  formatDoctorReport,
  issuesFoundMessage,
  manifestInvalidIssue,
  NO_ISSUES,
  type CheckedFragment,
  type DoctorIssue,
  type DriftChange,
  type NamedFragment,
} from '../doctor/checks.js';
import {
  DOCTOR_FORMATS,
  formatGithubAnnotations,
  type DoctorFormat,
} from '../doctor/github-format.js';
import { AgentInitError, NewerUnreadableManifestError } from '../errors.js';
import { DOCTOR_ISSUES, SUCCESS } from '../exit-codes.js';
import {
  computeChanges,
  readProjectText,
  readUserOwnedBlocks,
  sharedFilesWithOutsideH1,
  type Change,
} from '../io/changes.js';
import { findBlocks } from '../io/managed-block.js';
import { MANIFEST_RECOVER_HINT, readManifest, type Manifest } from '../io/manifest.js';
import { buildPlan } from '../plan/build-plan.js';
import type { Registry } from '../registry/load.js';
import type { TeamFragmentIssue } from '../registry/load-team.js';
import {
  resolveSelection,
  type ProjectFacts,
  type ResolvedSelection,
  type Selection,
} from '../registry/resolve.js';
import { closestMatch } from '../suggest.js';
import type { ProjectProfile } from '../types.js';
import { underRail } from '../ui/brand.js';
import type { Logger } from '../ui/logger.js';
import { paintDoctorChecks, paintDoctorReport } from '../ui/paint.js';
import {
  loadProjectRegistry,
  logTeamFragmentWarnings,
} from './load-project-registry.js';
import { fragmentVersions } from './sync.js';
// Inlined by tsdown — same source `init` uses for the manifest `cliVersion`.
import pkg from '../../package.json' with { type: 'json' };

export interface DoctorOptions {
  readonly stdout?: Writable;
  readonly registryDir?: string;
  readonly now?: Date;
  /** Default `text`. `github` prints workflow-command annotations before the summary. */
  readonly format?: DoctorFormat;
  /** Warnings count toward exit `2` and `--json` `ok: false`; severity fields stay as-is. */
  readonly strict?: boolean;
}

export function parseDoctorFormat(value: string): DoctorFormat {
  const format = value.trim();
  if (format.length === 0) {
    throw new AgentInitError('Flag --format requires a format name.');
  }
  if (!isDoctorFormat(format)) {
    const suggestion = closestMatch(format, DOCTOR_FORMATS);
    const hint = suggestion === undefined ? '' : ` Did you mean "${suggestion}"?`;
    throw new AgentInitError(
      `Unknown format "${format}".${hint} Valid formats: ${DOCTOR_FORMATS.join(', ')}.`,
    );
  }
  return format;
}

function isDoctorFormat(value: string): value is DoctorFormat {
  for (const format of DOCTOR_FORMATS) {
    if (format === value) return true;
  }
  return false;
}

/**
 * detect → resolve → plan → read-only `computeChanges`.
 * Never writes, including when the manifest is absent.
 * `--agents` is ignored: the manifest is the saved selection.
 */
export async function doctor(ctx: RunContext, logger: Logger, options: DoctorOptions = {}): Promise<number> {
  const loaded = await loadProjectRegistry({
    projectRoot: ctx.cwd,
    ...(options.registryDir === undefined ? {} : { registryDir: options.registryDir }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
  logTeamFragmentWarnings(logger, loaded.warnings);
  const registry = loaded.registry;
  const teamErrors = loaded.errors;
  const root = ctx.cwd;
  let manifest: Manifest | null;
  try {
    manifest = await readManifest(root, pkg.version);
  } catch (error) {
    if (!(error instanceof AgentInitError)) throw error;
    // Corrupt/unreadable manifest: report as a check failure (exit 2), not a crash (exit 1).
    if (error instanceof NewerUnreadableManifestError) {
      const version = error.manifestVersion;
      return finishDoctor(
        ctx,
        logger,
        options,
        [
          ...teamFragmentDoctorIssues(teamErrors),
          manifestInvalidIssue(newerUnreadableManifestMessage(version), newerUnreadableManifestDoctorFix(version)),
        ],
        [formatCliVersionNotice(version, pkg.version)],
      );
    }
    return finishDoctor(ctx, logger, options, [
      ...teamFragmentDoctorIssues(teamErrors),
      manifestInvalidIssue(error.message, MANIFEST_RECOVER_HINT),
    ]);
  }
  const versionNotice =
    manifest === null
      ? undefined
      : cliCompatNotice(assessCliCompat(pkg.version, manifest.cliVersion));
  const notices = versionNotice === undefined ? [] : [versionNotice];
  const issues =
    manifest === null
      ? collectDoctorIssues(uninitializedInput(root, registry, teamErrors))
      : await issuesForManifest(root, registry, manifest, teamErrors);

  return finishDoctor(ctx, logger, options, issues, notices);
}

function teamFragmentDoctorIssues(errors: readonly TeamFragmentIssue[]): DoctorIssue[] {
  return checkTeamFragments(errors);
}

function finishDoctor(
  ctx: RunContext,
  logger: Logger,
  options: DoctorOptions,
  issues: readonly DoctorIssue[],
  notices: readonly string[] = [],
): number {
  const strict = options.strict === true;
  const report = doctorReport(issues, notices, { strict });
  const { errors, warnings } = countBySeverity(issues);
  if (ctx.json) writeStdout(options, `${JSON.stringify(report, null, 2)}\n`);
  else {
    if (options.format === 'github') {
      const annotations = formatGithubAnnotations(issues);
      if (annotations.length > 0) writeStdout(options, annotations);
    }
    if (logger.theme.tty) {
      for (const notice of notices) logger.warn(notice);
      const checks = doctorChecklist(issues);
      logger.info(underRail(paintDoctorChecks(checks, logger.theme), logger.theme, logger.columns));
      if (errors === 0 && warnings === 0) logger.close(NO_ISSUES);
      else if (errors === 0) logger.close(issuesFoundMessage(errors, warnings), { tone: 'warn' });
      else logger.close(issuesFoundMessage(errors, warnings), { tone: 'error' });
    } else if (errors === 0 && warnings === 0) {
      for (const notice of notices) logger.warn(notice);
      logger.close(NO_ISSUES);
    } else {
      for (const notice of notices) logger.warn(notice);
      logger.info(paintDoctorReport(formatDoctorReport(issues), logger.theme));
      logger.close();
    }
  }
  return report.ok ? SUCCESS : DOCTOR_ISSUES;
}

/**
 * Validate the directory before reporting "Not initialized", so a monorepo
 * root still exits `1`. Other checks need a saved selection.
 */
function uninitializedInput(
  root: string,
  registry: Registry,
  teamErrors: readonly TeamFragmentIssue[],
) {
  detectProject(root, registry);
  return {
    initialized: false as const,
    changes: [],
    unselected: [],
    fragments: [],
    packages: {},
    warnings: [],
    legacyFiles: [],
    cliVersions: { running: pkg.version, manifest: pkg.version },
    manifestFiles: new Set<string>(),
    teamFragmentErrors: teamErrors,
  };
}

async function issuesForManifest(
  root: string,
  registry: Registry,
  manifest: Manifest,
  teamErrors: readonly TeamFragmentIssue[],
): Promise<DoctorIssue[]> {
  const detection = detectForDoctor(root, registry, manifest);
  // Sticky team ids may leave the merge when a file is invalid or deleted;
  // keep other checks running on the ids that are still resolvable (PRD §4.4 / §6.5).
  const selection = selectionFrom(manifest, registry);
  const resolved = resolveSelection(registry, selection, factsFor(detection));
  const profile = profileFor(root, detection, manifest, selection);
  const omitBlockH1 = await sharedFilesWithOutsideH1(root);
  const userOwnedBlocks = await readUserOwnedBlocks(root);
  const plan = buildPlan(profile, resolved, {
    includeWorkflows: manifest.selections.workflows,
    copilotInline: manifest.selections.copilotInline,
    ...(omitBlockH1.size > 0 ? { omitBlockH1 } : {}),
    ...(userOwnedBlocks.size > 0 ? { userOwnedBlocks } : {}),
  });
  const changes = await driftChanges(root, await computeChanges(root, plan, manifest));
  const existing = detection.mode === 'existing';
  return collectDoctorIssues({
    initialized: true,
    changes,
    unselected: existing ? unselectedFragments(registry, detection, manifest) : [],
    fragments: existing ? checkedFragments(resolved) : [],
    packages: existing ? installedPackages(root) : {},
    warnings: plan.warnings,
    legacyFiles: findLegacyFiles(root),
    cliVersions: { running: pkg.version, manifest: manifest.cliVersion },
    manifestFiles: new Set(Object.keys(manifest.files)),
    teamFragmentErrors: teamErrors,
    manifestFragments: manifest.fragments,
    resolvedFragments: fragmentVersions(resolved),
    ...(existing
      ? {
          language: {
            saved: manifest.selections.language,
            detected: detection.draft.language,
          },
        }
      : {}),
  });
}

/**
 * A greenfield manifest still has no `package.json` after the first write.
 * Generated files are not ignorable, so `detectProject` would reject the directory.
 */
function detectForDoctor(root: string, registry: Registry, manifest: Manifest): DetectionResult {
  if (manifest.mode === 'greenfield' && readPackageJson(root) === null) {
    return {
      mode: 'greenfield',
      gitRoot: findGitRoot(root),
      existingAgentFiles: findExistingAgentFiles(root),
    };
  }
  return detectProject(root, registry);
}

function selectionFrom(manifest: Manifest, registry: Registry): Selection {
  const selections = manifest.selections;
  return {
    language: selections.language,
    architecture: selections.architecture,
    frameworks: knownSelectionIds(selections.frameworks, registry),
    libraries: knownSelectionIds(selections.libraries, registry),
    origin: {},
  };
}

function knownSelectionIds(ids: readonly string[], registry: Registry): string[] {
  return ids.filter((id) => registry.byId.has(id));
}

function profileFor(
  root: string,
  detection: DetectionResult,
  manifest: Manifest,
  selection: Selection,
): ProjectProfile {
  const selections = manifest.selections;
  const frameworks = [...selection.frameworks];
  const libraries = [...selection.libraries];
  const agents = [...selections.agents];
  if (detection.mode === 'greenfield') {
    return {
      root,
      mode: 'greenfield',
      name: null,
      packageManager: null,
      srcDir: 'src',
      language: selections.language,
      allowJs: false,
      checkJs: false,
      moduleSystem: null,
      packages: {},
      scripts: {},
      frameworks,
      libraries,
      architecture: { id: selections.architecture, confidence: 1 },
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
    language: selections.language,
    allowJs: draft.allowJs,
    checkJs: draft.checkJs,
    moduleSystem: draft.moduleSystem,
    packages: draft.packages,
    scripts: draft.scripts,
    frameworks,
    libraries,
    architecture: { id: selections.architecture, confidence: draft.architecture.confidence },
    folders: draft.folders,
    conventions: draft.conventions,
    agents,
    existingAgentFiles: draft.existingAgentFiles,
    isMonorepo: draft.isMonorepo,
  };
}

function factsFor(detection: DetectionResult): ProjectFacts {
  if (detection.mode === 'greenfield') return { packages: {}, files: [] };
  return { packages: { ...detection.draft.packages }, files: [] };
}

function installedPackages(root: string): Record<string, string | null> {
  const pkg = readPackageJson(root);
  if (pkg === null) return {};
  return resolveVersions(root, pkg);
}

function unselectedFragments(registry: Registry, detection: DetectionResult, manifest: Manifest): NamedFragment[] {
  if (detection.mode !== 'existing') return [];
  const selected = new Set([...manifest.selections.frameworks, ...manifest.selections.libraries]);
  const excluded = new Set(manifest.selections.excluded);
  const detected = [...detection.draft.frameworks, ...detection.draft.libraries];
  const fragments: NamedFragment[] = [];
  for (const id of detected) {
    if (selected.has(id) || excluded.has(id)) continue;
    const meta = registry.byId.get(id)?.meta;
    fragments.push({ id, name: meta?.name ?? id });
  }
  return fragments;
}

/**
 * Package checks follow the fragments `buildPlan` compiles. A `requires`
 * dependency is included even when the manifest selection does not list it.
 */
function checkedFragments(resolved: ResolvedSelection): CheckedFragment[] {
  const checked: CheckedFragment[] = [];
  for (const fragment of resolved.fragments) {
    const meta = fragment.meta;
    if (meta.category !== 'framework' && meta.category !== 'library') continue;
    checked.push({
      id: meta.id,
      name: meta.name,
      packages: meta.detect?.packages ?? [],
      appliesTo: meta.appliesTo ?? {},
    });
  }
  return checked;
}

async function driftChanges(root: string, changes: readonly Change[]): Promise<DriftChange[]> {
  const drifted: DriftChange[] = [];
  for (const change of changes) {
    const blockMissing = await isMissingBlock(root, change);
    drifted.push({
      kind: change.kind,
      path: change.path,
      ...(change.blockId === undefined ? {} : { blockId: change.blockId }),
      ...(blockMissing ? { blockMissing: true } : {}),
    });
  }
  return drifted;
}

/**
 * A planned block that is absent from the file. `computeChanges` reports that
 * as `conflict-edited` when the key is in the manifest, and as
 * `conflict-unmanaged` when it was never recorded (new output from a newer CLI).
 */
async function isMissingBlock(root: string, change: Change): Promise<boolean> {
  if (change.blockId === undefined) return false;
  if (change.kind !== 'conflict-edited' && change.kind !== 'conflict-unmanaged') return false;
  const text = await readProjectText(root, change.path);
  if (text === null) return true;
  return !findBlocks(text, change.path).some((block) => block.id === change.blockId);
}

function writeStdout(options: DoctorOptions, text: string): void {
  if (options.stdout === undefined) {
    throw new AgentInitError('Cannot write command output.');
  }
  options.stdout.write(text);
}

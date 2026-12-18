import type { Writable } from 'node:stream';
import { assessCliCompat, cliCompatNotice, formatCliVersionNotice } from '../cli-compat.js';
import { compareText } from '../compare-text.js';
import { requireInteractiveOrYes, type RunContext } from '../context.js';
import { INIT_FIX } from '../doctor/checks.js';
import { AgentInitError, NewerUnreadableManifestError } from '../errors.js';
import { SUCCESS } from '../exit-codes.js';
import { applyRemoveAll, type ApplyReportEntry } from '../io/apply.js';
import { computeRemoveChanges } from '../io/changes.js';
import { readManifest, type Manifest } from '../io/manifest.js';
import type { Registry } from '../registry/load.js';
import { matchFragmentIds } from '../registry/match-ids.js';
import type { Fragment } from '../registry/parse.js';
import { fragmentName } from '../ui/catalog.js';
import type { Logger } from '../ui/logger.js';
import { paintFileTree } from '../ui/paint.js';
import { createClackPrompter, type Prompter } from '../ui/prompter.js';
import { formatDiffs, formatFileTree, type ReportFile } from '../ui/report.js';
import type { SavedSelections } from '../ui/saved-selection.js';
import {
  loadProjectRegistry,
  logTeamFragmentWarnings,
  requireValidTeamRegistry,
} from './load-project-registry.js';
import {
  emitSyncReport,
  syncFromManifest,
  type DetectedSelectionIds,
  type SyncOptions,
} from './sync.js';
import pkg from '../../package.json' with { type: 'json' };

export interface RemoveOptions extends SyncOptions {
  readonly all?: boolean;
  readonly ids?: readonly string[];
  readonly registryDir?: string;
  readonly stdout?: Writable;
  readonly prompter?: Prompter;
  readonly now?: Date;
  /** Fixed backup folder suffix for tests (see `ApplyOptions.backupSuffix`). */
  readonly backupSuffix?: string;
  readonly shouldStop?: () => boolean;
  readonly onAtomicWrite?: (active: boolean) => void;
}

export interface RemovePlan {
  /** Ids the user named that are not in frameworks/libraries (or are excluded). */
  readonly notSelected: readonly string[];
  /** Framework ids to drop from `selections.frameworks`. */
  readonly frameworks: readonly string[];
  /** Library ids to drop from `selections.libraries`. */
  readonly libraries: readonly string[];
  /** Every id being removed (frameworks + libraries), sorted. */
  readonly toRemove: readonly string[];
}

const REMOVED = 'Removed agentinit files.';
const MIXED_ALL = 'Pass fragment ids or `--all`, not both.';
const NEED_IDS_OR_ALL = 'Specify at least one fragment id, or pass `--all`.';
const CHANGE_SETUP_HINT = 'Run `npx @agentinit/cli init` and choose Change setup.';
const WORKFLOWS_HINT =
  'Workflows are all-or-nothing. Run `npx @agentinit/cli init` with `--no-workflows` to turn them off.';

/**
 * Tear down owned files: `--all` deletes everything agentinit wrote; fragment
 * ids drop those selections, record an opt-out, and regenerate (PRD §6.6).
 */
export async function remove(ctx: RunContext, logger: Logger, options: RemoveOptions = {}): Promise<number> {
  requireInteractiveOrYes(ctx);

  const ids = options.ids ?? [];
  if (options.all === true) {
    if (ids.length > 0) throw new AgentInitError(MIXED_ALL);
    return removeAll(ctx, logger, options);
  }
  if (ids.length === 0) throw new AgentInitError(NEED_IDS_OR_ALL);
  return removeIds(ctx, logger, ids, options);
}

async function removeIds(
  ctx: RunContext,
  logger: Logger,
  ids: readonly string[],
  options: RemoveOptions,
): Promise<number> {
  const loaded = await loadProjectRegistry({
    projectRoot: ctx.cwd,
    ...(options.registryDir === undefined ? {} : { registryDir: options.registryDir }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
  const registry = requireValidTeamRegistry(loaded);
  logTeamFragmentWarnings(logger, loaded.warnings);

  let manifest: Manifest | null;
  try {
    manifest = await readManifest(ctx.cwd, pkg.version);
  } catch (error) {
    if (error instanceof NewerUnreadableManifestError) {
      logger.warn(formatCliVersionNotice(error.manifestVersion, pkg.version));
    }
    throw error;
  }
  if (manifest === null) {
    throw new AgentInitError('Not initialized.', { hint: INIT_FIX });
  }

  // Detection joins saved selections inside the sync, so the plan is made there:
  // a library that is detected but not yet saved is still "selected" (PRD §6.6).
  let plan: RemovePlan | undefined;
  const result = await syncFromManifest(
    ctx,
    logger,
    registry,
    manifest,
    (current, detected) => {
      plan = planRemovals(registry, current, ids, detected);
      return applyRemoveTransform(current, plan);
    },
    options,
  );
  if (plan === undefined) {
    throw new AgentInitError('Could not plan the removal.');
  }

  const notices = [...removeReportNotices(registry, plan), ...result.notices];
  return emitSyncReport(ctx, logger, options, { ...result, notices });
}

/**
 * Validate ids and compute the selection transform. Throws before any write
 * when an id is unknown (and not a sticky saved selection), the wrong category,
 * or still required by a selected fragment that is not also being removed.
 *
 * A sticky id that left the registry (deleted team file) can still be removed
 * from the manifest so projects are not stuck on `Unknown fragment`.
 *
 * `detected` holds the ids the re-sync would add from detection. They count as
 * selected, both for the id being removed and for its dependents.
 */
export function planRemovals(
  registry: Registry,
  saved: SavedSelections,
  ids: readonly string[],
  detected: DetectedSelectionIds = { frameworks: [], libraries: [] },
): RemovePlan {
  const matched = matchFragmentIds(registry, ids);
  const removable: { readonly id: string; readonly category: 'framework' | 'library' }[] = [];
  for (const result of matched) {
    if (result.kind === 'unknown') {
      const category = stickyRemovableCategory(saved, result.id);
      if (category === undefined) {
        throw unknownFragmentError(result.id, result.suggestion);
      }
      removable.push({ id: result.id, category });
      continue;
    }
    removable.push({
      id: result.fragment.meta.id,
      category: removableCategory(result.fragment),
    });
  }

  const selected = selectedIds(saved, detected);
  const excluded = new Set(saved.excluded);
  const notSelected: string[] = [];
  const toRemoveSet = new Set<string>();
  const categoryById = new Map<string, 'framework' | 'library'>();

  for (const entry of removable) {
    if (!selected.has(entry.id) || excluded.has(entry.id)) {
      notSelected.push(entry.id);
      continue;
    }
    toRemoveSet.add(entry.id);
    categoryById.set(entry.id, entry.category);
  }

  assertNoOrphanDependents(registry, saved, detected, toRemoveSet);

  const frameworks: string[] = [];
  const libraries: string[] = [];
  for (const id of toRemoveSet) {
    const category = categoryById.get(id);
    if (category === 'framework') frameworks.push(id);
    else if (category === 'library') libraries.push(id);
  }

  return {
    notSelected: [...new Set(notSelected)].sort(compareText),
    frameworks: frameworks.sort(compareText),
    libraries: libraries.sort(compareText),
    toRemove: [...toRemoveSet].sort(compareText),
  };
}

/** Category for a sticky saved id that is no longer in the registry. */
function stickyRemovableCategory(
  saved: SavedSelections,
  id: string,
): 'framework' | 'library' | undefined {
  if (saved.frameworks.includes(id)) return 'framework';
  if (saved.libraries.includes(id)) return 'library';
  return undefined;
}

export function applyRemoveTransform(saved: SavedSelections, plan: RemovePlan): SavedSelections {
  if (plan.toRemove.length === 0) return saved;

  const drop = new Set(plan.toRemove);
  const excluded = new Set(saved.excluded);
  for (const id of plan.toRemove) excluded.add(id);

  return {
    ...saved,
    frameworks: saved.frameworks.filter((id) => !drop.has(id)).sort(compareText),
    libraries: saved.libraries.filter((id) => !drop.has(id)).sort(compareText),
    excluded: [...excluded].sort(compareText),
  };
}

async function removeAll(
  ctx: RunContext,
  logger: Logger,
  options: RemoveOptions,
): Promise<number> {
  const root = ctx.cwd;
  // Teardown must succeed even with broken team fragments still on disk.

  let manifest: Awaited<ReturnType<typeof readManifest>>;
  try {
    manifest = await readManifest(root, pkg.version);
  } catch (error) {
    if (error instanceof NewerUnreadableManifestError) {
      logger.warn(formatCliVersionNotice(error.manifestVersion, pkg.version));
    }
    throw error;
  }
  if (manifest === null) {
    throw new AgentInitError('Not initialized.', { hint: INIT_FIX });
  }

  const compat = assessCliCompat(pkg.version, manifest.cliVersion);
  if (compat.kind === 'behind' && !ctx.force) {
    // Still emit the version notice before exiting so mixed-version CI logs stay consistent.
    logger.warn(compat.notice);
    throw new AgentInitError(compat.message);
  }
  const versionNotice = cliCompatNotice(compat);
  const notices = versionNotice === undefined ? [] : [versionNotice];

  const changes = await computeRemoveChanges(root, manifest);
  const applied = await applyRemoveAll(root, changes, {
    now: options.now ?? new Date(),
    ...(options.backupSuffix === undefined ? {} : { backupSuffix: options.backupSuffix }),
    yes: ctx.yes,
    force: ctx.force,
    dryRun: ctx.dryRun,
    ...(!ctx.yes && !ctx.force ? { prompter: prompterFor(options, logger) } : {}),
    ...(options.shouldStop === undefined ? {} : { shouldStop: options.shouldStop }),
    ...(options.onAtomicWrite === undefined ? {} : { onAtomicWrite: options.onAtomicWrite }),
  });

  return reportRemoveAll(ctx, logger, options, applied.report, applied.backupsPath, notices);
}

function reportRemoveAll(
  ctx: RunContext,
  logger: Logger,
  options: RemoveOptions,
  report: readonly ApplyReportEntry[],
  backupsPath: string | undefined,
  notices: readonly string[],
): number {
  const files = report.map(reportFile);
  if (ctx.json) {
    writeStdout(
      options,
      `${JSON.stringify({ files, dryRun: ctx.dryRun, backupsPath: backupsPath ?? null, notices }, null, 2)}\n`,
    );
    return SUCCESS;
  }

  for (const notice of notices) logger.warn(notice);
  const tree = formatFileTree(files);
  if (tree.length > 0) logger.info(paintFileTree(tree, logger.theme));
  if (ctx.dryRun) {
    const diffs = formatDiffs(files, logger.theme);
    if (diffs.length > 0) logger.info(diffs);
  }
  for (const entry of report) {
    if (entry.action === 'skipped') {
      logger.warn(`Kept ${entry.blockId === undefined ? entry.path : `the agentinit section of ${entry.path}`} (edited).`);
    }
  }
  if (backupsPath !== undefined) {
    logger.info(`Kept backups at ${backupsPath}`);
  }
  logger.close(ctx.dryRun ? dryRunDone(files) : REMOVED, { ttyOnly: true });
  return SUCCESS;
}

/**
 * Reject when a remaining selected fragment still `requires` an id being
 * removed. Dependents named in the same command are fine.
 */
function assertNoOrphanDependents(
  registry: Registry,
  saved: SavedSelections,
  detected: DetectedSelectionIds,
  toRemove: ReadonlySet<string>,
): void {
  if (toRemove.size === 0) return;

  const remaining = new Set(
    [...selectedIds(saved, detected)].filter(
      (id) => !toRemove.has(id) && !saved.excluded.includes(id),
    ),
  );

  const blockers: { readonly removed: string; readonly dependent: string }[] = [];
  for (const id of remaining) {
    const fragment = registry.byId.get(id);
    if (fragment === undefined) continue;
    const requires = ruleRequires(fragment);
    if (requires === undefined) continue;
    for (const required of requires) {
      if (!toRemove.has(required)) continue;
      blockers.push({ removed: required, dependent: id });
    }
  }

  if (blockers.length === 0) return;
  blockers.sort(
    (left, right) =>
      compareText(left.removed, right.removed) || compareText(left.dependent, right.dependent),
  );

  const dependentsByRemoved = new Map<string, string[]>();
  for (const { removed, dependent } of blockers) {
    const existing = dependentsByRemoved.get(removed);
    if (existing === undefined) {
      dependentsByRemoved.set(removed, [dependent]);
      continue;
    }
    if (!existing.includes(dependent)) existing.push(dependent);
  }

  const clauses = [...dependentsByRemoved.entries()].map(([removed, dependents]) => {
    const named = [...dependents].sort(compareText).map((id) => `"${id}"`).join(', ');
    return `"${removed}" — required by ${named}`;
  });
  throw new AgentInitError(`Cannot remove ${clauses.join('; cannot remove ')}.`);
}

function removableCategory(fragment: Fragment): 'framework' | 'library' {
  const category = fragment.meta.category;
  switch (category) {
    case 'framework':
    case 'library':
      return category;
    case 'language':
    case 'architecture':
      throw new AgentInitError(
        `Cannot remove ${category} "${fragment.meta.id}" — it replaces a value rather than removing one.`,
        { hint: CHANGE_SETUP_HINT },
      );
    case 'workflow':
      throw new AgentInitError(`Cannot remove workflow "${fragment.meta.id}".`, {
        hint: WORKFLOWS_HINT,
      });
    default: {
      const unexpected: never = category;
      throw new AgentInitError(`Cannot remove fragment "${String(unexpected)}".`);
    }
  }
}

function selectedIds(saved: SavedSelections, detected: DetectedSelectionIds): Set<string> {
  return new Set([
    ...saved.frameworks,
    ...saved.libraries,
    ...detected.frameworks,
    ...detected.libraries,
  ]);
}

function unknownFragmentError(id: string, suggestion: string | undefined): AgentInitError {
  if (suggestion === undefined) {
    return new AgentInitError(`Unknown fragment "${id}".`);
  }
  return new AgentInitError(`Unknown fragment "${id}". Did you mean "${suggestion}"?`);
}

function ruleRequires(fragment: Fragment): readonly string[] | undefined {
  if (fragment.meta.category === 'workflow') return undefined;
  return fragment.meta.requires;
}

function removeReportNotices(registry: Registry, plan: RemovePlan): string[] {
  const lines: string[] = [];
  for (const id of plan.notSelected) {
    lines.push(`${fragmentName(registry, id)} (${id}) is not selected.`);
  }
  if (plan.toRemove.length > 0) {
    const names = plan.toRemove.map((id) => fragmentName(registry, id)).join(', ');
    lines.push(`Removed: ${names}.`);
  }
  return lines;
}

function reportFile(entry: ApplyReportEntry): ReportFile {
  return {
    path: entry.path,
    action: entry.action,
    diff: entry.diff,
    ...(entry.blockId === undefined ? {} : { blockId: entry.blockId }),
  };
}

function dryRunDone(files: readonly ReportFile[]): string {
  const count = files.filter((file) => file.action !== 'unchanged' && file.action !== 'skipped').length;
  const noun = count === 1 ? 'change' : 'changes';
  return `Would apply ${String(count)} ${noun}.`;
}

function prompterFor(options: RemoveOptions, logger: Logger): Prompter {
  if (options.prompter !== undefined) return options.prompter;
  return createClackPrompter(logger.theme);
}

function writeStdout(options: RemoveOptions, text: string): void {
  if (options.stdout === undefined) {
    throw new AgentInitError('Cannot write command output.');
  }
  options.stdout.write(text);
}

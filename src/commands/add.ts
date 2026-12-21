import type { Writable } from 'node:stream';
import { formatCliVersionNotice } from '../cli-compat.js';
import { compareText } from '../compare-text.js';
import { requireInteractiveOrYes, type RunContext } from '../context.js';
import type { DetectionResult } from '../detect/index.js';
import { INIT_FIX } from '../doctor/checks.js';
import { AgentInitError, NewerUnreadableManifestError } from '../errors.js';
import { readManifest, type Manifest } from '../io/manifest.js';
import type { Registry } from '../registry/load.js';
import { matchFragmentIds } from '../registry/match-ids.js';
import type { Fragment } from '../registry/parse.js';
import {
  filterCompatibleLibraries,
  fragmentAppliesToNotices,
  missingDetectPackages,
  type ProjectFacts,
} from '../registry/resolve.js';
import { fragmentName } from '../ui/catalog.js';
import type { Logger } from '../ui/logger.js';
import type { Prompter } from '../ui/prompter.js';
import type { SavedSelections } from '../ui/saved-selection.js';
import {
  loadProjectRegistry,
  logTeamFragmentWarnings,
  requireValidTeamRegistry,
} from './load-project-registry.js';
import {
  asSavedSelections,
  detectForSync,
  emitSyncReport,
  factsFor,
  mergeSelectionIds,
  syncFromManifest,
  type SyncOptions,
} from './sync.js';
import pkg from '../../package.json' with { type: 'json' };

/** Detected framework/library ids that sync unions with saved selections. */
export interface DetectedSelections {
  readonly frameworks: readonly string[];
  readonly libraries: readonly string[];
}

export interface AddOptions extends SyncOptions {
  readonly ids?: readonly string[];
  readonly registryDir?: string;
  readonly stdout?: Writable;
  readonly prompter?: Prompter;
}

export interface AddPlan {
  /** Ids the user named that are already in frameworks/libraries and not excluded. */
  readonly alreadySelected: readonly string[];
  /** Framework ids to put on `selections.frameworks`. */
  readonly frameworks: readonly string[];
  /** Library ids to put on `selections.libraries`. */
  readonly libraries: readonly string[];
  /** Every id being added (frameworks + libraries), sorted. */
  readonly toAdd: readonly string[];
  /** Required ids pulled in that the user did not name. */
  readonly requiredExtras: readonly { readonly id: string; readonly requiredBy: string }[];
  /** Force-only warnings (missing package / out of range) still written with `--force`. */
  readonly forceWarnings: readonly string[];
}

const CHANGE_SETUP_HINT = 'Run `npx @agentinit/cli init` and choose Change setup.';
const WORKFLOWS_HINT =
  'Workflows are all-or-nothing. Run `npx @agentinit/cli init` without `--no-workflows` to turn them on.';

/**
 * Add framework/library fragment ids to an initialized project and regenerate
 * only what changes (PRD §6.6). Validates every id before the first write.
 */
export async function add(
  ctx: RunContext,
  logger: Logger,
  options: AddOptions = {},
): Promise<number> {
  requireInteractiveOrYes(ctx);

  const ids = options.ids ?? [];
  if (ids.length === 0) {
    throw new AgentInitError('Specify at least one fragment id to add.');
  }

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

  const detection = detectForSync(ctx.cwd, registry, manifest);
  const facts = factsFor(detection);
  const saved = asSavedSelections(manifest.selections);
  const plan = planAdditions(
    registry,
    saved,
    ids,
    facts,
    ctx.force,
    detectedSelections(detection),
  );

  const result = await syncFromManifest(
    ctx,
    logger,
    registry,
    manifest,
    (current) => applyAddTransform(current, plan),
    options,
  );

  const notices = [...addReportNotices(registry, plan), ...result.notices];
  return emitSyncReport(ctx, logger, options, { ...result, notices });
}

/**
 * Validate ids and compute the selection transform. Throws before any write
 * when an id is unknown, the wrong category, out of range, missing, conflicts,
 * or incompatible with the frameworks sync would select.
 */
export function planAdditions(
  registry: Registry,
  saved: SavedSelections,
  ids: readonly string[],
  facts: ProjectFacts,
  force: boolean,
  detected: DetectedSelections = { frameworks: [], libraries: [] },
): AddPlan {
  const matched = matchFragmentIds(registry, ids);
  const fragments: Fragment[] = [];
  for (const result of matched) {
    if (result.kind === 'unknown') {
      throw unknownFragmentError(result.id, result.suggestion);
    }
    assertAddableCategory(result.fragment);
    fragments.push(result.fragment);
  }

  const selected = selectedIds(saved);
  const excluded = new Set(saved.excluded);
  const alreadySelected: string[] = [];
  const requestedNew: Fragment[] = [];

  for (const fragment of fragments) {
    const id = fragment.meta.id;
    if (selected.has(id) && !excluded.has(id)) {
      alreadySelected.push(id);
      continue;
    }
    requestedNew.push(fragment);
  }

  const expanded = expandRequired(registry, requestedNew, selected, excluded);
  const forceWarnings: string[] = [];
  // User-named ids first so error text names what they typed, not a `requires` dep.
  const checkOrder = [
    ...requestedNew.map((fragment) => fragment.meta.id),
    ...expanded.toAdd.filter((id) => !requestedNew.some((fragment) => fragment.meta.id === id)),
  ];

  for (const id of checkOrder) {
    const fragment = registry.byId.get(id);
    if (fragment === undefined) {
      throw new AgentInitError(`Unknown fragment "${id}".`);
    }
    const missing = missingDetectPackages(fragment, facts.packages);
    const packageName = missing[0];
    if (packageName !== undefined) {
      const message = `${packageName} is not installed`;
      if (!force) throw new AgentInitError(message);
      forceWarnings.push(message);
    }
    for (const notice of fragmentAppliesToNotices(fragment, facts.packages)) {
      if (notice.kind !== 'unsupported-version') continue;
      const range = appliesToRange(fragment, notice.package);
      const message =
        range === undefined
          ? `${notice.package}@${notice.version} is outside the supported range for "${notice.fragmentId}".`
          : `${notice.package}@${notice.version} is outside the supported range ${range}.`;
      if (!force) throw new AgentInitError(message);
      forceWarnings.push(message);
    }
  }

  const beforeAdd = selectionAfterAdd(registry, saved, [], detected);
  const afterAdd = selectionAfterAdd(registry, saved, expanded.toAdd, detected);
  assertNoConflicts(registry, afterAdd, expanded.toAdd, beforeAdd);
  assertCompatible(registry, afterAdd.frameworks, expanded.toAdd);

  const frameworks: string[] = [];
  const libraries: string[] = [];
  for (const id of expanded.toAdd) {
    const fragment = registry.byId.get(id);
    if (fragment === undefined) continue;
    if (fragment.meta.category === 'framework') frameworks.push(id);
    else if (fragment.meta.category === 'library') libraries.push(id);
  }

  return {
    alreadySelected: alreadySelected.sort(compareText),
    frameworks: frameworks.sort(compareText),
    libraries: libraries.sort(compareText),
    toAdd: expanded.toAdd,
    requiredExtras: expanded.requiredExtras,
    forceWarnings,
  };
}

export function applyAddTransform(saved: SavedSelections, plan: AddPlan): SavedSelections {
  if (plan.toAdd.length === 0) return saved;

  const frameworks = new Set(saved.frameworks);
  const libraries = new Set(saved.libraries);
  const excluded = new Set(saved.excluded);

  for (const id of plan.toAdd) excluded.delete(id);
  for (const id of plan.frameworks) frameworks.add(id);
  for (const id of plan.libraries) libraries.add(id);

  return {
    ...saved,
    frameworks: [...frameworks].sort(compareText),
    libraries: [...libraries].sort(compareText),
    excluded: [...excluded].sort(compareText),
  };
}

function expandRequired(
  registry: Registry,
  roots: readonly Fragment[],
  selected: ReadonlySet<string>,
  excluded: ReadonlySet<string>,
): {
  readonly toAdd: readonly string[];
  readonly requiredExtras: readonly { readonly id: string; readonly requiredBy: string }[];
} {
  const toAdd = new Set<string>();
  const requiredExtras: { id: string; requiredBy: string }[] = [];
  const queue: Fragment[] = [...roots];

  for (const root of roots) toAdd.add(root.meta.id);

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) continue;
    const requires = ruleRequires(current);
    if (requires === undefined) continue;

    for (const id of requires) {
      if (toAdd.has(id)) continue;
      if (selected.has(id) && !excluded.has(id)) continue;
      const dependency = registry.byId.get(id);
      if (dependency === undefined) {
        throw new AgentInitError(`Unknown fragment "${id}" required by "${current.meta.id}".`);
      }
      if (dependency.meta.category !== 'framework' && dependency.meta.category !== 'library') {
        throw new AgentInitError(
          `"${current.meta.id}" requires "${id}" (${dependency.meta.category}), which cannot be added.`,
          {
            hint:
              dependency.meta.category === 'workflow'
                ? WORKFLOWS_HINT
                : CHANGE_SETUP_HINT,
          },
        );
      }
      toAdd.add(id);
      requiredExtras.push({ id, requiredBy: current.meta.id });
      queue.push(dependency);
    }
  }

  requiredExtras.sort(
    (left, right) =>
      compareText(left.id, right.id) || compareText(left.requiredBy, right.requiredBy),
  );
  return { toAdd: [...toAdd].sort(compareText), requiredExtras };
}

/**
 * Frameworks/libraries sync would pass to resolve after this add: detection ∪
 * saved ∪ toAdd, minus excluded (with toAdd removed from excluded).
 */
function selectionAfterAdd(
  registry: Registry,
  saved: SavedSelections,
  toAdd: readonly string[],
  detected: DetectedSelections,
): { readonly frameworks: readonly string[]; readonly libraries: readonly string[] } {
  const excluded = new Set(saved.excluded);
  for (const id of toAdd) excluded.delete(id);

  const savedFrameworks = [...saved.frameworks];
  const savedLibraries = [...saved.libraries];
  for (const id of toAdd) {
    const fragment = registry.byId.get(id);
    if (fragment === undefined) continue;
    if (fragment.meta.category === 'framework') savedFrameworks.push(id);
    else if (fragment.meta.category === 'library') savedLibraries.push(id);
  }

  return {
    frameworks: mergeSelectionIds(detected.frameworks, savedFrameworks, excluded),
    libraries: mergeSelectionIds(detected.libraries, savedLibraries, excluded),
  };
}

/**
 * Reject when this add newly introduces a `conflictsWith` pair. Origin is
 * ignored: sync marks every sticky id `detected`, so `findConflicts` would
 * stay quiet. Ids already in the pre-add (detection ∪ saved) selection do not
 * count as newly introduced — a `requires` pull of an already-detected id
 * must not surface an existing silent detected conflict.
 */
function assertNoConflicts(
  registry: Registry,
  after: { readonly frameworks: readonly string[]; readonly libraries: readonly string[] },
  toAdd: readonly string[],
  before: { readonly frameworks: readonly string[]; readonly libraries: readonly string[] },
): void {
  if (toAdd.length === 0) return;

  const selected = new Set([...after.frameworks, ...after.libraries]);
  const previouslySelected = new Set([...before.frameworks, ...before.libraries]);
  const newlySelected = new Set(toAdd.filter((id) => !previouslySelected.has(id)));
  if (newlySelected.size === 0) return;

  const seen = new Set<string>();
  let first: { readonly a: string; readonly b: string } | undefined;

  for (const id of [...selected].sort(compareText)) {
    const fragment = registry.byId.get(id);
    if (fragment === undefined || fragment.meta.category === 'workflow') continue;
    const conflictsWith = fragment.meta.conflictsWith;
    if (conflictsWith === undefined) continue;

    for (const otherId of conflictsWith) {
      if (otherId === id || !selected.has(otherId)) continue;
      if (!newlySelected.has(id) && !newlySelected.has(otherId)) continue;
      const ordered =
        compareText(id, otherId) <= 0 ? { a: id, b: otherId } : { a: otherId, b: id };
      const key = `${ordered.a}\0${ordered.b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      first ??= ordered;
    }
  }

  if (first === undefined) return;
  throw new AgentInitError(`"${first.a}" conflicts with "${first.b}".`);
}

/**
 * Reject libraries that sync would drop via `compatibleWith` so the report
 * never claims "Added" for an id that never lands in the manifest.
 */
function assertCompatible(
  registry: Registry,
  frameworkIds: readonly string[],
  toAdd: readonly string[],
): void {
  const libraryIds = toAdd.filter((id) => registry.byId.get(id)?.meta.category === 'library');
  const { notices } = filterCompatibleLibraries(registry, libraryIds, frameworkIds);
  const notice = notices[0];
  if (notice?.kind !== 'incompatible') return;

  const name = fragmentName(registry, notice.fragmentId);
  if (notice.cause === 'different-framework') {
    throw new AgentInitError(`${name} targets a different framework.`);
  }
  throw new AgentInitError(`${name} needs a supported framework; none was selected.`);
}

function detectedSelections(detection: DetectionResult): DetectedSelections {
  if (detection.mode === 'greenfield') {
    return { frameworks: [], libraries: [] };
  }
  return {
    frameworks: detection.draft.frameworks,
    libraries: detection.draft.libraries,
  };
}

function assertAddableCategory(fragment: Fragment): void {
  const category = fragment.meta.category;
  switch (category) {
    case 'framework':
    case 'library':
      return;
    case 'language':
    case 'architecture':
      throw new AgentInitError(
        `Cannot add ${category} "${fragment.meta.id}" — it replaces a value rather than adding one.`,
        { hint: CHANGE_SETUP_HINT },
      );
    case 'workflow':
      throw new AgentInitError(`Cannot add workflow "${fragment.meta.id}".`, {
        hint: WORKFLOWS_HINT,
      });
    default: {
      const unexpected: never = category;
      throw new AgentInitError(`Cannot add fragment "${String(unexpected)}".`);
    }
  }
}

function selectedIds(saved: SavedSelections): Set<string> {
  return new Set([...saved.frameworks, ...saved.libraries]);
}

function unknownFragmentError(id: string, suggestion: string | undefined): AgentInitError {
  if (suggestion === undefined) {
    return new AgentInitError(`Unknown fragment "${id}".`);
  }
  return new AgentInitError(`Unknown fragment "${id}". Did you mean "${suggestion}"?`);
}

function appliesToRange(fragment: Fragment, packageName: string): string | undefined {
  if (fragment.meta.category === 'workflow') return undefined;
  return fragment.meta.appliesTo?.[packageName];
}

function ruleRequires(fragment: Fragment): readonly string[] | undefined {
  if (fragment.meta.category === 'workflow') return undefined;
  return fragment.meta.requires;
}

function addReportNotices(registry: Registry, plan: AddPlan): string[] {
  const lines: string[] = [];
  for (const warning of plan.forceWarnings) lines.push(warning);
  for (const id of plan.alreadySelected) {
    lines.push(`${fragmentName(registry, id)} (${id}) is already selected.`);
  }
  if (plan.toAdd.length > 0) {
    const names = plan.toAdd.map((id) => fragmentName(registry, id)).join(', ');
    lines.push(`Added: ${names}.`);
  }
  for (const extra of plan.requiredExtras) {
    lines.push(
      `${fragmentName(registry, extra.id)} was added because ${fragmentName(registry, extra.requiredBy)} requires it.`,
    );
  }
  return lines;
}

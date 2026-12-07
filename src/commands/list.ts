import type { Writable } from 'node:stream';
import type { RunContext } from '../context.js';
import { compareText } from '../compare-text.js';
import { AgentInitError } from '../errors.js';
import { SUCCESS } from '../exit-codes.js';
import { FRAGMENT_CATEGORIES, type Registry } from '../registry/load.js';
import type { Fragment } from '../registry/parse.js';
import { closestMatch } from '../suggest.js';
import type { FragmentCategory } from '../types.js';
import type { Logger } from '../ui/logger.js';
import { paintGroupedList } from '../ui/paint.js';
import {
  loadProjectRegistry,
  logTeamFragmentWarnings,
  requireValidTeamRegistry,
} from './load-project-registry.js';

export interface ListOptions {
  stdout: Writable;
  registryDir?: string;
  category?: string;
  now?: Date;
}

/** Additive `list --json` field; TTY column uses the same labels. */
export type ListSource = 'bundled' | 'team' | 'replaces bundled';

interface ListEntry {
  id: string;
  name: string;
  category: FragmentCategory;
  version: string;
  description: string;
  /** Package name → semver range; empty when the fragment applies to every version. */
  appliesTo: Record<string, string>;
  source: ListSource;
}

export async function list(ctx: RunContext, logger: Logger, options: ListOptions): Promise<number> {
  const category = readCategory(options.category);
  const loaded = await loadProjectRegistry({
    projectRoot: ctx.cwd,
    ...(options.registryDir === undefined ? {} : { registryDir: options.registryDir }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
  const registry = requireValidTeamRegistry(loaded);
  logTeamFragmentWarnings(logger, loaded.warnings);
  const entries = listEntries(registry, category);

  if (ctx.json) {
    // The logger sends info() to stderr in json mode so stdout stays a payload.
    options.stdout.write(`${JSON.stringify(entries, null, 2)}\n`);
    return SUCCESS;
  }

  const body = entries.length === 0 ? 'No fragments available.' : formatGrouped(entries);
  logger.info(entries.length === 0 ? body : paintGroupedList(body, logger.theme));
  logger.close();
  return SUCCESS;
}

function listEntries(registry: Registry, category: FragmentCategory | undefined): ListEntry[] {
  const fragments = category === undefined ? fragmentsInCategoryOrder(registry) : registry.byCategory(category);
  return fragments.map((fragment) => ({
    id: fragment.meta.id,
    name: fragment.meta.name,
    category: fragment.meta.category,
    version: fragment.meta.version,
    description: fragment.meta.description,
    appliesTo: sortedAppliesTo(fragment),
    source: listSource(fragment),
  }));
}

function listSource(fragment: Fragment): ListSource {
  if (fragment.replaces !== undefined) return 'replaces bundled';
  return fragment.source;
}

function sortedAppliesTo(fragment: Fragment): Record<string, string> {
  const ranges = fragment.meta.category === 'workflow' ? undefined : fragment.meta.appliesTo;
  const sorted: Record<string, string> = {};
  for (const name of Object.keys(ranges ?? {}).sort(compareText)) {
    const range = ranges?.[name];
    if (range !== undefined) sorted[name] = range;
  }
  return sorted;
}

function formatAppliesTo(appliesTo: Readonly<Record<string, string>>): string {
  return Object.entries(appliesTo)
    .map(([name, range]) => `${name} ${range}`)
    .join(', ');
}

function fragmentsInCategoryOrder(registry: Registry): Fragment[] {
  const ordered: Fragment[] = [];
  for (const category of FRAGMENT_CATEGORIES) {
    ordered.push(...registry.byCategory(category));
  }
  return ordered;
}

function formatGrouped(entries: readonly ListEntry[]): string {
  const idWidth = Math.max(...entries.map((entry) => entry.id.length));
  const nameWidth = Math.max(...entries.map((entry) => entry.name.length));
  const sourceWidth = Math.max(...entries.map((entry) => entry.source.length));
  const blocks: string[] = [];
  for (const category of FRAGMENT_CATEGORIES) {
    const rows = entries.filter((entry) => entry.category === category);
    if (rows.length === 0) continue;
    const lines = rows.map((row) => {
      const line = `  ${row.id.padEnd(idWidth)}  ${row.name.padEnd(nameWidth)}  ${row.source.padEnd(sourceWidth)}  ${row.description}`;
      const ranges = formatAppliesTo(row.appliesTo);
      return ranges.length === 0 ? line : `${line}  ${ranges}`;
    });
    blocks.push([category, ...lines].join('\n'));
  }
  return blocks.join('\n\n');
}

function readCategory(value: string | undefined): FragmentCategory | undefined {
  if (value === undefined) return undefined;
  const category = value.trim();
  if (category.length === 0) {
    throw new AgentInitError('Flag --category requires a category name.');
  }
  if (!isFragmentCategory(category)) {
    const suggestion = closestMatch(category, FRAGMENT_CATEGORIES);
    const hint = suggestion === undefined ? '' : ` Did you mean "${suggestion}"?`;
    throw new AgentInitError(
      `Unknown category "${category}".${hint} Valid categories: ${FRAGMENT_CATEGORIES.join(', ')}.`,
    );
  }
  return category;
}

function isFragmentCategory(value: string): value is FragmentCategory {
  for (const category of FRAGMENT_CATEGORIES) {
    if (category === value) return true;
  }
  return false;
}

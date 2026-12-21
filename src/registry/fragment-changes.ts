import { compareText } from '../compare-text.js';

/** One id that entered, left, or changed version between two manifest `fragments` maps. */
export interface FragmentChange {
  readonly id: string;
  /** Previous version, or `null` when the id was added. */
  readonly from: string | null;
  /** Next version, or `null` when the id was removed. */
  readonly to: string | null;
}

/**
 * Diff two manifest `fragments` maps (id → version). Sorted by id with
 * `compareText`. Shared by `update` (TTY / `--json`) and later `doctor`.
 */
export function fragmentChanges(
  previous: Readonly<Record<string, string>>,
  next: Readonly<Record<string, string>>,
): FragmentChange[] {
  const ids = new Set([...Object.keys(previous), ...Object.keys(next)]);
  const changes: FragmentChange[] = [];
  for (const id of [...ids].sort(compareText)) {
    const from = previous[id] ?? null;
    const to = next[id] ?? null;
    if (from === to) continue;
    changes.push({ id, from, to });
  }
  return changes;
}

/** One TTY / pipe line for a fragment change (no heading). */
export function formatFragmentChangeLine(change: FragmentChange): string {
  if (change.from === null) return `${change.id} added`;
  if (change.to === null) return `${change.id} removed`;
  return `${change.id} ${change.from} → ${change.to}`;
}

/** "Rule updates" block, or `undefined` when there are no changes. */
export function formatRuleUpdates(changes: readonly FragmentChange[]): string | undefined {
  if (changes.length === 0) return undefined;
  return ['Rule updates', ...changes.map(formatFragmentChangeLine)].join('\n');
}

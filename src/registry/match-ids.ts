import { closestMatch } from '../suggest.js';
import type { Registry } from './load.js';
import type { Fragment } from './parse.js';

export type MatchFragmentResult =
  | { readonly id: string; readonly kind: 'matched'; readonly fragment: Fragment }
  | { readonly id: string; readonly kind: 'unknown'; readonly suggestion?: string };

/**
 * Resolve user-typed fragment ids against the registry. Duplicate inputs are
 * reported once (first occurrence wins). Unknown ids carry the closest id when
 * edit distance is within `closestMatch`'s default.
 */
export function matchFragmentIds(
  registry: Registry,
  ids: readonly string[],
): MatchFragmentResult[] {
  const candidates = registry.fragments.map((fragment) => fragment.meta.id);
  const seen = new Set<string>();
  const results: MatchFragmentResult[] = [];

  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);

    const fragment = registry.byId.get(id);
    if (fragment !== undefined) {
      results.push({ id, kind: 'matched', fragment });
      continue;
    }

    const suggestion = closestMatch(id, candidates);
    results.push(
      suggestion === undefined
        ? { id, kind: 'unknown' }
        : { id, kind: 'unknown', suggestion },
    );
  }

  return results;
}

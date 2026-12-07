import type { Registry } from './load.js';
import { createRegistry } from './load.js';
import type { Fragment } from './parse.js';

const REFERENCE_FIELDS = ['requires', 'conflictsWith', 'compatibleWith'] as const;

export interface MergeIssue {
  readonly path: string;
  readonly message: string;
}

export interface MergeRegistriesResult {
  readonly registry: Registry;
  readonly errors: readonly MergeIssue[];
}

/**
 * Pure merge of bundled and team fragments. A team id replaces the bundled
 * fragment completely and records `replaces`. `requires` / `conflictsWith` /
 * `compatibleWith` on team rule fragments are checked against the merged id set.
 */
export function mergeRegistries(bundled: Registry, team: readonly Fragment[]): MergeRegistriesResult {
  const teamById = new Map<string, Fragment>();
  for (const fragment of team) {
    teamById.set(fragment.meta.id, fragment);
  }

  const merged: Fragment[] = [];
  for (const fragment of bundled.fragments) {
    if (teamById.has(fragment.meta.id)) continue;
    merged.push(fragment.source === 'bundled' ? fragment : { ...fragment, source: 'bundled' });
  }

  const errors: MergeIssue[] = [];
  const mergedIds = new Set<string>([
    ...bundled.fragments.map((fragment) => fragment.meta.id),
    ...team.map((fragment) => fragment.meta.id),
  ]);

  for (const fragment of team) {
    const replaces = bundled.byId.has(fragment.meta.id) ? fragment.meta.id : undefined;
    const tagged: Fragment = {
      ...fragment,
      source: 'team',
      ...(replaces === undefined ? {} : { replaces }),
    };
    errors.push(...referenceIssues(tagged, mergedIds));
    merged.push(tagged);
  }

  return { registry: createRegistry(merged), errors };
}

function referenceIssues(fragment: Fragment, ids: ReadonlySet<string>): MergeIssue[] {
  if (fragment.meta.category === 'workflow') return [];
  const issues: MergeIssue[] = [];
  for (const field of REFERENCE_FIELDS) {
    const references = fragment.meta[field];
    if (references === undefined) continue;
    for (const id of references) {
      if (!ids.has(id)) {
        issues.push({
          path: fragment.sourcePath,
          message: `${field}: unknown id "${id}"`,
        });
      }
    }
  }
  return issues;
}

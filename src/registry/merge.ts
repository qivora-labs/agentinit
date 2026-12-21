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
 * `compatibleWith` on team rule fragments are checked against the merged id
 * set; fragments with unknown references are reported and omitted (so a bad
 * replacement leaves the bundled fragment in place). Dropping one team
 * fragment can invalidate others that required it; those are dropped too.
 */
export function mergeRegistries(bundled: Registry, team: readonly Fragment[]): MergeRegistriesResult {
  const errors: MergeIssue[] = [];
  let remaining = [...team];

  for (;;) {
    const ids = new Set<string>([
      ...bundled.fragments.map((fragment) => fragment.meta.id),
      ...remaining.map((fragment) => fragment.meta.id),
    ]);
    const next: Fragment[] = [];
    let rejectedAny = false;
    for (const fragment of remaining) {
      const issues = referenceIssues(fragment, ids);
      if (issues.length > 0) {
        errors.push(...issues);
        rejectedAny = true;
        continue;
      }
      next.push(fragment);
    }
    remaining = next;
    if (!rejectedAny) break;
  }

  const teamById = new Map(remaining.map((fragment) => [fragment.meta.id, fragment]));
  const merged: Fragment[] = [];
  for (const fragment of bundled.fragments) {
    if (teamById.has(fragment.meta.id)) continue;
    merged.push(fragment.source === 'bundled' ? fragment : { ...fragment, source: 'bundled' });
  }

  for (const fragment of remaining) {
    const replaces = bundled.byId.has(fragment.meta.id) ? fragment.meta.id : undefined;
    merged.push({
      ...fragment,
      source: 'team',
      ...(replaces === undefined ? {} : { replaces }),
    });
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

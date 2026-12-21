import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadRegistry } from '../../src/registry/load.js';
import { matchFragmentIds } from '../../src/registry/match-ids.js';
import { registryOf, ruleFragment } from '../ui/stub-registry.js';

const sampleDir = fileURLToPath(new URL('../fixtures/registry-sample', import.meta.url));

describe('matchFragmentIds', () => {
  it('returns the fragment for an exact id', () => {
    const registry = registryOf([ruleFragment('zustand', 'library'), ruleFragment('vitest', 'library')]);
    expect(matchFragmentIds(registry, ['zustand'])).toEqual([
      { id: 'zustand', kind: 'matched', fragment: registry.byId.get('zustand') },
    ]);
  });

  it('returns unknown with a suggestion when an id is close', () => {
    const registry = registryOf([ruleFragment('zustand', 'library'), ruleFragment('vitest', 'library')]);
    expect(matchFragmentIds(registry, ['zustnd'])).toEqual([
      { id: 'zustnd', kind: 'unknown', suggestion: 'zustand' },
    ]);
  });

  it('returns unknown without a suggestion when nothing is close', () => {
    const registry = registryOf([ruleFragment('zustand', 'library'), ruleFragment('vitest', 'library')]);
    expect(matchFragmentIds(registry, ['xyzzy'])).toEqual([{ id: 'xyzzy', kind: 'unknown' }]);
  });

  it('reports a duplicate input id once', () => {
    const registry = registryOf([ruleFragment('zustand', 'library')]);
    expect(matchFragmentIds(registry, ['zustand', 'zustand', 'zustnd'])).toEqual([
      { id: 'zustand', kind: 'matched', fragment: registry.byId.get('zustand') },
      { id: 'zustnd', kind: 'unknown', suggestion: 'zustand' },
    ]);
  });

  it('matches a real registry id from the sample fixture', async () => {
    const registry = await loadRegistry(sampleDir);
    const [result] = matchFragmentIds(registry, ['vitest']);
    expect(result?.kind).toBe('matched');
    if (result?.kind === 'matched') {
      expect(result.fragment.meta.category).toBe('library');
    }
  });
});

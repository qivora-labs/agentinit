import { describe, expect, it } from 'vitest';
import {
  formatFragmentChangeLine,
  formatRuleUpdates,
  fragmentChanges,
} from '../../src/registry/fragment-changes.js';

describe('fragmentChanges', () => {
  it.each([
    {
      name: 'empty maps',
      previous: {},
      next: {},
      expected: [],
    },
    {
      name: 'identical maps',
      previous: { zustand: '1.0.0', vitest: '1.0.0' },
      next: { zustand: '1.0.0', vitest: '1.0.0' },
      expected: [],
    },
    {
      name: 'version bump',
      previous: { zustand: '1.0.0' },
      next: { zustand: '1.1.0' },
      expected: [{ id: 'zustand', from: '1.0.0', to: '1.1.0' }],
    },
    {
      name: 'added id',
      previous: { zustand: '1.0.0' },
      next: { zustand: '1.0.0', vitest: '2.0.0' },
      expected: [{ id: 'vitest', from: null, to: '2.0.0' }],
    },
    {
      name: 'removed id',
      previous: { zustand: '1.0.0', vitest: '2.0.0' },
      next: { zustand: '1.0.0' },
      expected: [{ id: 'vitest', from: '2.0.0', to: null }],
    },
    {
      name: 'mixed changes sorted by id',
      previous: { zod: '1.0.0', zustand: '1.0.0' },
      next: { vitest: '2.0.0', zustand: '1.1.0' },
      expected: [
        { id: 'vitest', from: null, to: '2.0.0' },
        { id: 'zod', from: '1.0.0', to: null },
        { id: 'zustand', from: '1.0.0', to: '1.1.0' },
      ],
    },
  ])('$name', ({ previous, next, expected }) => {
    expect(fragmentChanges(previous, next)).toEqual(expected);
  });
});

describe('formatFragmentChangeLine', () => {
  it.each([
    {
      name: 'updated',
      change: { id: 'zustand', from: '1.0.0', to: '1.1.0' },
      line: 'zustand 1.0.0 → 1.1.0',
    },
    {
      name: 'added',
      change: { id: 'vitest', from: null, to: '2.0.0' },
      line: 'vitest added',
    },
    {
      name: 'removed',
      change: { id: 'zod', from: '1.0.0', to: null },
      line: 'zod removed',
    },
  ])('$name', ({ change, line }) => {
    expect(formatFragmentChangeLine(change)).toBe(line);
  });
});

describe('formatRuleUpdates', () => {
  it('returns undefined when there are no changes', () => {
    expect(formatRuleUpdates([])).toBeUndefined();
  });

  it('prefixes a Rule updates heading', () => {
    expect(
      formatRuleUpdates([
        { id: 'vitest', from: null, to: '2.0.0' },
        { id: 'zustand', from: '1.0.0', to: '1.1.0' },
      ]),
    ).toBe('Rule updates\nvitest added\nzustand 1.0.0 → 1.1.0');
  });
});

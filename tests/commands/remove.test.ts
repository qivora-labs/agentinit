import { describe, expect, it } from 'vitest';
import { applyRemoveTransform, planRemovals } from '../../src/commands/remove.js';
import { AgentInitError } from '../../src/errors.js';
import { parseFragment } from '../../src/registry/parse.js';
import type { SavedSelections } from '../../src/ui/saved-selection.js';
import { registryOf, ruleFragment } from '../ui/stub-registry.js';

function workflowFragment(id: string) {
  return parseFragment(
    `---
id: ${id}
name: ${id}
category: workflow
version: 1.0.0
order: 10
description: ${id} description
sources:
  - https://example.com/docs
verifiedAt: 2026-10-30
---

## Purpose
Test workflow.
`,
    `workflows/${id}.md`,
  );
}

const removeRegistry = registryOf([
  ruleFragment('typescript', 'language'),
  ruleFragment('flat', 'architecture'),
  ruleFragment('nextjs-app-router', 'framework'),
  ruleFragment(
    'tailwind',
    'library',
    `detect:
  packages: ["tailwindcss"]
`,
  ),
  ruleFragment(
    'shadcn',
    'library',
    `detect:
  files: ["components.json"]
requires:
  - tailwind
`,
  ),
  ruleFragment(
    'zustand',
    'library',
    `detect:
  packages: ["zustand"]
`,
  ),
  ruleFragment(
    'react-query',
    'library',
    `detect:
  packages: ["@tanstack/react-query"]
requires:
  - zustand
`,
  ),
  workflowFragment('implement-task'),
]);

function saved(overrides: Partial<SavedSelections> = {}): SavedSelections {
  return {
    language: 'typescript',
    frameworks: ['nextjs-app-router'],
    libraries: ['tailwind', 'shadcn', 'zustand', 'react-query'],
    architecture: 'flat',
    agents: ['cursor'],
    excluded: [],
    workflows: true,
    copilotInline: false,
    ...overrides,
  };
}

describe('planRemovals', () => {
  it('rejects an unknown id with a suggestion', () => {
    expect(() => planRemovals(removeRegistry, saved(), ['zustnd'])).toThrow(
      /Unknown fragment "zustnd"\. Did you mean "zustand"\?/u,
    );
  });

  it('rejects language and architecture ids', () => {
    expect(() => planRemovals(removeRegistry, saved(), ['typescript'])).toThrow(
      /Cannot remove language "typescript"/u,
    );
    expect(() => planRemovals(removeRegistry, saved(), ['flat'])).toThrow(
      /Cannot remove architecture "flat"/u,
    );
  });

  it('rejects workflow ids', () => {
    expect(() => planRemovals(removeRegistry, saved(), ['implement-task'])).toThrow(
      /Cannot remove workflow "implement-task"/u,
    );
  });

  it('reports a not-selected id without treating it as an error', () => {
    const plan = planRemovals(
      removeRegistry,
      saved({ libraries: ['tailwind', 'shadcn'] }),
      ['zustand'],
    );
    expect(plan.notSelected).toEqual(['zustand']);
    expect(plan.toRemove).toEqual([]);
  });

  it('removes a sticky saved id that left the registry', () => {
    const plan = planRemovals(
      removeRegistry,
      saved({ libraries: ['tailwind', 'gone-team-rule'] }),
      ['gone-team-rule'],
    );
    expect(plan.toRemove).toEqual(['gone-team-rule']);
    expect(plan.libraries).toEqual(['gone-team-rule']);
    expect(plan.notSelected).toEqual([]);
  });

  it('still rejects an unknown id that was never selected', () => {
    expect(() => planRemovals(removeRegistry, saved({ libraries: ['tailwind'] }), ['gone-team-rule'])).toThrow(
      /Unknown fragment "gone-team-rule"/u,
    );
  });

  it('treats an excluded id as not selected', () => {
    const plan = planRemovals(
      removeRegistry,
      saved({ libraries: ['zustand'], excluded: ['zustand'] }),
      ['zustand'],
    );
    expect(plan.notSelected).toEqual(['zustand']);
    expect(plan.toRemove).toEqual([]);
  });

  it('blocks removing a required id unless dependents are removed too', () => {
    expect(() => planRemovals(removeRegistry, saved(), ['tailwind'])).toThrow(
      /Cannot remove "tailwind" — required by "shadcn"/u,
    );

    const plan = planRemovals(removeRegistry, saved(), ['tailwind', 'shadcn']);
    expect(plan.toRemove).toEqual(['shadcn', 'tailwind']);
  });

  it('names every blocked removal when several ids still have dependents', () => {
    expect(() => planRemovals(removeRegistry, saved(), ['tailwind', 'zustand'])).toThrow(
      /Cannot remove "tailwind" — required by "shadcn"; cannot remove "zustand" — required by "react-query"/u,
    );
  });

  it('plans framework and library removals', () => {
    const plan = planRemovals(removeRegistry, saved(), [
      'zustand',
      'react-query',
      'nextjs-app-router',
    ]);
    expect(plan.toRemove).toEqual(['nextjs-app-router', 'react-query', 'zustand']);
    expect(plan.frameworks).toEqual(['nextjs-app-router']);
    expect(plan.libraries).toEqual(['react-query', 'zustand']);
    expect(plan.notSelected).toEqual([]);
  });
});

describe('planRemovals with detected ids', () => {
  const detected = { frameworks: [], libraries: ['zustand'] };

  it('removes a detected library that is not saved yet', () => {
    const plan = planRemovals(removeRegistry, saved({ libraries: ['tailwind'] }), ['zustand'], detected);
    expect(plan.toRemove).toEqual(['zustand']);
    expect(plan.notSelected).toEqual([]);
  });

  it('reports a detected library that is already excluded as not selected', () => {
    const plan = planRemovals(
      removeRegistry,
      saved({ libraries: ['tailwind'], excluded: ['zustand'] }),
      ['zustand'],
      detected,
    );
    expect(plan.toRemove).toEqual([]);
    expect(plan.notSelected).toEqual(['zustand']);
  });

  it('exits 1 when a detected dependent that is not saved still requires the id', () => {
    expect(() =>
      planRemovals(removeRegistry, saved({ libraries: ['tailwind'] }), ['tailwind'], {
        frameworks: [],
        libraries: ['shadcn'],
      }),
    ).toThrow('Cannot remove "tailwind" — required by "shadcn".');
  });

  it('allows the removal when the detected dependent is excluded', () => {
    const plan = planRemovals(
      removeRegistry,
      saved({ libraries: ['tailwind'], excluded: ['shadcn'] }),
      ['tailwind'],
      { frameworks: [], libraries: ['shadcn'] },
    );
    expect(plan.toRemove).toEqual(['tailwind']);
  });
});

describe('applyRemoveTransform', () => {
  it('drops ids from selections and adds them to excluded', () => {
    const plan = planRemovals(removeRegistry, saved(), ['zustand', 'react-query']);
    const next = applyRemoveTransform(saved(), plan);
    expect(next.libraries).toEqual(['shadcn', 'tailwind']);
    expect(next.excluded).toEqual(['react-query', 'zustand']);
    expect(next.frameworks).toEqual(['nextjs-app-router']);
  });

  it('is a no-op when nothing is selected to remove', () => {
    const plan = planRemovals(removeRegistry, saved({ libraries: [] }), ['zustand']);
    const before = saved({ libraries: [] });
    expect(applyRemoveTransform(before, plan)).toEqual(before);
  });

  it('throws AgentInitError for dependents', () => {
    expect(() => planRemovals(removeRegistry, saved(), ['tailwind'])).toThrow(AgentInitError);
  });
});

import { describe, expect, it } from 'vitest';
import { applyAddTransform, planAdditions } from '../../src/commands/add.js';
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

const addRegistry = registryOf([
  ruleFragment('typescript', 'language'),
  ruleFragment('flat', 'architecture'),
  ruleFragment('nextjs-app-router', 'framework'),
  ruleFragment('react-vite', 'framework'),
  ruleFragment(
    'vitest',
    'library',
    `detect:
  packages: ["vitest"]
appliesTo:
  vitest: ">=2"
conflictsWith:
  - jest
`,
  ),
  ruleFragment(
    'jest',
    'library',
    `detect:
  packages: ["jest"]
appliesTo:
  jest: ">=29"
`,
  ),
  ruleFragment(
    'zustand',
    'library',
    `detect:
  packages: ["zustand"]
appliesTo:
  zustand: ">=5"
requires:
  - vitest
compatibleWith:
  - nextjs-app-router
`,
  ),
  ruleFragment(
    'needs-language',
    'library',
    `detect:
  packages: ["needs-language"]
appliesTo:
  needs-language: ">=1"
requires:
  - typescript
`,
  ),
  workflowFragment('implement-task'),
]);

function saved(overrides: Partial<SavedSelections> = {}): SavedSelections {
  return {
    language: 'typescript',
    frameworks: [],
    libraries: [],
    architecture: 'flat',
    agents: ['cursor'],
    excluded: [],
    workflows: true,
    copilotInline: false,
    ...overrides,
  };
}

describe('planAdditions', () => {
  it('rejects an unknown id with a suggestion', () => {
    expect(() =>
      planAdditions(addRegistry, saved(), ['zustnd'], { packages: {}, files: [] }, false),
    ).toThrow(/Unknown fragment "zustnd"\. Did you mean "zustand"\?/u);
  });

  it('rejects language and architecture ids', () => {
    expect(() =>
      planAdditions(addRegistry, saved(), ['typescript'], { packages: {}, files: [] }, false),
    ).toThrow(/Cannot add language "typescript"/u);
    expect(() =>
      planAdditions(addRegistry, saved(), ['flat'], { packages: {}, files: [] }, false),
    ).toThrow(/Cannot add architecture "flat"/u);
  });

  it('rejects workflow ids', () => {
    expect(() =>
      planAdditions(addRegistry, saved(), ['implement-task'], { packages: {}, files: [] }, false),
    ).toThrow(/Cannot add workflow "implement-task"/u);
  });

  it('reports a conflict when the added id conflicts with a selected one', () => {
    expect(() =>
      planAdditions(
        addRegistry,
        saved({ libraries: ['vitest'] }),
        ['jest'],
        { packages: { jest: '29.0.0', vitest: '2.0.0' }, files: [] },
        false,
      ),
    ).toThrow(/"jest" conflicts with "vitest"/u);
  });

  it('reports a conflict when the added id conflicts with a detected-only id', () => {
    expect(() =>
      planAdditions(
        addRegistry,
        saved(),
        ['jest'],
        { packages: { jest: '29.0.0', vitest: '2.0.0' }, files: [] },
        false,
        { frameworks: [], libraries: ['vitest'] },
      ),
    ).toThrow(/"jest" conflicts with "vitest"/u);
  });

  it('does not treat an existing detected conflict as blocking an unrelated add', () => {
    const plan = planAdditions(
      addRegistry,
      saved({ frameworks: ['nextjs-app-router'] }),
      ['zustand'],
      { packages: { zustand: '5.0.0', vitest: '2.0.0', jest: '29.0.0' }, files: [] },
      false,
      { frameworks: ['nextjs-app-router'], libraries: ['vitest', 'jest'] },
    );
    expect(plan.toAdd).toEqual(['vitest', 'zustand']);
  });

  it('rejects a library incompatible with the frameworks sync would select', () => {
    expect(() =>
      planAdditions(
        addRegistry,
        saved({ frameworks: ['react-vite'] }),
        ['zustand'],
        { packages: { zustand: '5.0.0', vitest: '2.0.0' }, files: [] },
        false,
      ),
    ).toThrow(/zustand targets a different framework/u);

    expect(() =>
      planAdditions(
        addRegistry,
        saved(),
        ['zustand'],
        { packages: { zustand: '5.0.0', vitest: '2.0.0' }, files: [] },
        false,
      ),
    ).toThrow(/zustand needs a supported framework; none was selected/u);
  });

  it('rejects a requires edge to a non-addable category', () => {
    expect(() =>
      planAdditions(
        addRegistry,
        saved(),
        ['needs-language'],
        { packages: { 'needs-language': '1.0.0' }, files: [] },
        false,
      ),
    ).toThrow(/"needs-language" requires "typescript" \(language\), which cannot be added/u);
  });

  it('auto-adds required fragments that are not selected', () => {
    const plan = planAdditions(
      addRegistry,
      saved({ frameworks: ['nextjs-app-router'] }),
      ['zustand'],
      { packages: { zustand: '5.0.0', vitest: '2.0.0' }, files: [] },
      false,
    );
    expect(plan.toAdd).toEqual(['vitest', 'zustand']);
    expect(plan.requiredExtras).toEqual([{ id: 'vitest', requiredBy: 'zustand' }]);
  });

  it('treats an already-selected id as a soft report', () => {
    const plan = planAdditions(
      addRegistry,
      saved({ libraries: ['zustand', 'vitest'], frameworks: ['nextjs-app-router'] }),
      ['zustand'],
      { packages: { zustand: '5.0.0', vitest: '2.0.0' }, files: [] },
      false,
    );
    expect(plan.alreadySelected).toEqual(['zustand']);
    expect(plan.toAdd).toEqual([]);
  });

  it('rejects a missing package unless force', () => {
    expect(() =>
      planAdditions(
        addRegistry,
        saved({ frameworks: ['nextjs-app-router'] }),
        ['zustand'],
        { packages: {}, files: [] },
        false,
      ),
    ).toThrow(AgentInitError);
    expect(() =>
      planAdditions(
        addRegistry,
        saved({ frameworks: ['nextjs-app-router'] }),
        ['zustand'],
        { packages: {}, files: [] },
        false,
      ),
    ).toThrow(/zustand is not installed/u);

    const plan = planAdditions(
      addRegistry,
      saved({ frameworks: ['nextjs-app-router'] }),
      ['zustand'],
      { packages: {}, files: [] },
      true,
    );
    expect(plan.forceWarnings.some((line) => line.includes('not installed'))).toBe(true);
    expect(plan.toAdd).toContain('zustand');
  });

  it('rejects an out-of-range package unless force', () => {
    expect(() =>
      planAdditions(
        addRegistry,
        saved({ frameworks: ['nextjs-app-router'] }),
        ['zustand'],
        { packages: { zustand: '4.0.0', vitest: '2.0.0' }, files: [] },
        false,
      ),
    ).toThrow(/outside the supported range/u);

    const plan = planAdditions(
      addRegistry,
      saved({ frameworks: ['nextjs-app-router'] }),
      ['zustand'],
      { packages: { zustand: '4.0.0', vitest: '2.0.0' }, files: [] },
      true,
    );
    expect(plan.forceWarnings.some((line) => line.includes('outside the supported range'))).toBe(
      true,
    );
  });
});

describe('applyAddTransform', () => {
  it('adds libraries, removes excluded, and keeps other fields', () => {
    const next = applyAddTransform(
      saved({ libraries: ['vitest'], excluded: ['zustand', 'other'] }),
      {
        alreadySelected: [],
        frameworks: [],
        libraries: ['zustand'],
        toAdd: ['zustand'],
        requiredExtras: [],
        forceWarnings: [],
      },
    );
    expect(next.libraries).toEqual(['vitest', 'zustand']);
    expect(next.excluded).toEqual(['other']);
  });
});

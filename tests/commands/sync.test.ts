import { describe, expect, it } from 'vitest';
import { mergeSelectionIds, setupFromSaved } from '../../src/commands/sync.js';
import { createRunContext } from '../../src/context.js';
import type { DetectionResult } from '../../src/detect/index.js';
import type { SavedSelections } from '../../src/ui/saved-selection.js';
import { sampleDraft } from '../ui/draft.js';
import { registryOf, ruleFragment } from '../ui/stub-registry.js';

function ctx() {
  return createRunContext({
    cwd: '/repo',
    yes: true,
    dryRun: false,
    agents: undefined,
    force: false,
    json: false,
    noWorkflows: false,
    copilotInline: undefined,
    stdinIsTTY: false,
    stdoutIsTTY: false,
  });
}

function saved(overrides: Partial<SavedSelections> = {}): SavedSelections {
  return {
    language: 'typescript-strict',
    frameworks: ['nextjs-app-router'],
    libraries: ['vitest'],
    architecture: 'feature-based',
    agents: ['cursor'],
    excluded: [],
    workflows: true,
    copilotInline: false,
    ...overrides,
  };
}

describe('mergeSelectionIds', () => {
  it('unions detection and saved, drops excluded, and sorts', () => {
    expect(
      mergeSelectionIds(['vitest', 'zustand'], ['tanstack-query', 'vitest'], new Set(['zustand'])),
    ).toEqual(['tanstack-query', 'vitest']);
  });
});

describe('setupFromSaved', () => {
  const registry = registryOf([
    ruleFragment('nextjs-app-router', 'framework'),
    ruleFragment('vitest', 'library'),
    ruleFragment('zustand', 'library'),
    ruleFragment('tanstack-query', 'library'),
    ruleFragment('feature-based', 'architecture'),
    ruleFragment('typescript-strict', 'language'),
  ]);

  it('marks existing re-sync selection origins as detected', () => {
    const detection: DetectionResult = {
      mode: 'existing',
      draft: sampleDraft(),
      notices: [],
      warnings: [],
      belowGitRoot: false,
      gitRoot: '/repo',
    };
    const setup = setupFromSaved(ctx(), detection, saved(), registry);
    expect(setup.selection.origin).toEqual({
      'typescript-strict': 'detected',
      'feature-based': 'detected',
      'nextjs-app-router': 'detected',
      vitest: 'detected',
    });
  });

  it('marks greenfield re-sync selection origins as detected', () => {
    const detection: DetectionResult = {
      mode: 'greenfield',
      gitRoot: null,
      existingAgentFiles: [],
    };
    const setup = setupFromSaved(ctx(), detection, saved({ frameworks: [], libraries: [] }), registry);
    expect(setup.selection.origin).toEqual({
      'typescript-strict': 'detected',
      'feature-based': 'detected',
    });
  });

  it('keeps saved-only libraries and still picks up newly detected ones', () => {
    const detection: DetectionResult = {
      mode: 'existing',
      draft: sampleDraft({ libraries: ['tanstack-query'] }),
      notices: [],
      warnings: [],
      belowGitRoot: false,
      gitRoot: '/repo',
    };
    const setup = setupFromSaved(
      ctx(),
      detection,
      saved({ libraries: ['zustand'] }),
      registry,
    );
    expect(setup.selection.libraries).toEqual(['tanstack-query', 'zustand']);
  });

  it('omits excluded ids from both detection and saved', () => {
    const detection: DetectionResult = {
      mode: 'existing',
      draft: sampleDraft({ libraries: ['vitest', 'zustand'] }),
      notices: [],
      warnings: [],
      belowGitRoot: false,
      gitRoot: '/repo',
    };
    const setup = setupFromSaved(
      ctx(),
      detection,
      saved({ libraries: ['zustand', 'tanstack-query'], excluded: ['zustand'] }),
      registry,
    );
    expect(setup.selection.libraries).toEqual(['tanstack-query', 'vitest']);
  });

  it('drops sticky saved ids that left the registry and notices them', () => {
    const detection: DetectionResult = {
      mode: 'existing',
      draft: sampleDraft({ libraries: ['vitest'] }),
      notices: [],
      warnings: [],
      belowGitRoot: false,
      gitRoot: '/repo',
    };
    const setup = setupFromSaved(
      ctx(),
      detection,
      saved({ libraries: ['vitest', 'gone-team-rule'] }),
      registry,
    );
    expect(setup.selection.libraries).toEqual(['vitest']);
    expect(setup.excludedNotices).toContain(
      'Dropped selected fragment "gone-team-rule" — it is no longer in the registry.',
    );
  });
});

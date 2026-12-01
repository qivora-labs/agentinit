import { describe, expect, it } from 'vitest';
import { setupFromSaved } from '../../src/commands/sync.js';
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
    ...overrides,
  };
}

describe('setupFromSaved', () => {
  const registry = registryOf([
    ruleFragment('nextjs-app-router', 'framework'),
    ruleFragment('vitest', 'library'),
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
});

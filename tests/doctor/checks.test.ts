import { describe, expect, it } from 'vitest';
import {
  checkAlwaysOn,
  checkChanges,
  checkFragmentPackages,
  checkFragmentUpdates,
  checkLanguageChange,
  checkLegacy,
  checkTeamFragments,
  checkUnselected,
  cliVersionsDiffer,
  collectDoctorIssues,
  countBySeverity,
  doctorChecklist,
  doctorReport,
  editedFix,
  formatDoctorReport,
  issuesFoundMessage,
  manifestInvalidIssue,
  notInitializedIssue,
  UPDATE_FIX,
  type DoctorCliVersions,
  type DriftChange,
} from '../../src/doctor/checks.js';

const FIX = 'npx @agentinit/cli init';
const RECOVER = 'Fix .agentinit/manifest.json, or delete it and run `agentinit init` again.';

const EDITED_RULE_FIX = editedFix({ path: '.cursor/rules/agentinit-zustand.mdc' });
const EDITED_BLOCK_FIX = editedFix({ path: 'AGENTS.md', blockId: 'core' });

const SAME_VERSIONS: DoctorCliVersions = { running: '0.1.0', manifest: '0.1.0' };
const EMPTY_MANIFEST_FILES = new Set<string>();

const zustand = {
  id: 'zustand',
  name: 'Zustand',
  packages: ['zustand'],
  appliesTo: { zustand: '>=4.4.3' },
};

describe('collectDoctorIssues', () => {
  it('reports only Not initialized when the manifest is absent', () => {
    expect(
      collectDoctorIssues({
        initialized: false,
        changes: [{ kind: 'create', path: 'AGENTS.md' }],
        unselected: [{ id: 'zustand', name: 'Zustand' }],
        fragments: [zustand],
        packages: {},
        warnings: [{ kind: 'always-on-tokens', tokens: 2000, limit: 1500 }],
        legacyFiles: ['.cursorrules'],
        cliVersions: SAME_VERSIONS,
        manifestFiles: EMPTY_MANIFEST_FILES,
      }),
    ).toEqual([
      { kind: 'not-initialized', severity: 'error', message: 'Not initialized', fix: FIX },
    ]);
  });

  it('reports team-fragment-invalid with Not initialized and keeps other checks when initialized', () => {
    const teamError = {
      path: '.agentinit/fragments/broken.md',
      message: 'version: must be valid semver',
    };
    expect(
      collectDoctorIssues({
        initialized: false,
        changes: [],
        unselected: [],
        fragments: [],
        packages: {},
        warnings: [],
        legacyFiles: [],
        cliVersions: SAME_VERSIONS,
        manifestFiles: EMPTY_MANIFEST_FILES,
        teamFragmentErrors: [teamError],
      }),
    ).toEqual([
      ...checkTeamFragments([teamError]),
      { kind: 'not-initialized', severity: 'error', message: 'Not initialized', fix: FIX },
    ]);

    const initialized = collectDoctorIssues({
      initialized: true,
      changes: [{ kind: 'update', path: 'AGENTS.md' }],
      unselected: [],
      fragments: [],
      packages: {},
      warnings: [],
      legacyFiles: [],
      cliVersions: SAME_VERSIONS,
      manifestFiles: EMPTY_MANIFEST_FILES,
      teamFragmentErrors: [teamError],
    });
    expect(initialized.some((issue) => issue.kind === 'team-fragment-invalid')).toBe(true);
    expect(initialized.some((issue) => issue.kind === 'outdated' || issue.kind === 'rules-update')).toBe(
      true,
    );
  });

  it('does not report a project with no supported framework', () => {
    expect(
      collectDoctorIssues({
        initialized: true,
        changes: [],
        unselected: [],
        fragments: [],
        packages: { typescript: '5.9.0' },
        warnings: [],
        legacyFiles: [],
        cliVersions: SAME_VERSIONS,
        manifestFiles: EMPTY_MANIFEST_FILES,
      }),
    ).toEqual([]);
  });

  it('reports language-changed when the family moves between JavaScript and TypeScript', () => {
    expect(
      collectDoctorIssues({
        initialized: true,
        changes: [],
        unselected: [],
        fragments: [],
        packages: {},
        warnings: [],
        legacyFiles: [],
        cliVersions: SAME_VERSIONS,
        manifestFiles: EMPTY_MANIFEST_FILES,
        language: { saved: 'javascript', detected: 'typescript-strict' },
      }),
    ).toEqual([
      {
        kind: 'language-changed',
        severity: 'error',
        message:
          'Project language is now TypeScript (manifest has JavaScript; detected TypeScript · strict).',
        fix: FIX,
      },
    ]);
  });
});

describe('checkLanguageChange', () => {
  it.each([
    ['javascript → typescript-strict', 'javascript', 'typescript-strict', true],
    ['typescript → javascript-jsdoc', 'typescript', 'javascript-jsdoc', true],
    ['typescript-strict → typescript (strictness only)', 'typescript-strict', 'typescript', false],
    ['javascript → javascript-jsdoc (JSDoc only)', 'javascript', 'javascript-jsdoc', false],
    ['same id', 'typescript-strict', 'typescript-strict', false],
  ] as const)('%s', (_name, saved, detected, reports) => {
    const issues = checkLanguageChange({ saved, detected });
    expect(issues.length > 0).toBe(reports);
    if (reports) {
      expect(issues[0]).toMatchObject({ kind: 'language-changed', severity: 'error', fix: FIX });
    }
  });

  it('returns nothing when language input is omitted', () => {
    expect(checkLanguageChange(undefined)).toEqual([]);
  });
});

describe('checkChanges', () => {
  it.each<[string, DriftChange, { kind: string; severity: string; path: string; message: string; fix: string }]>([
    [
      'missing file',
      { kind: 'create', path: '.cursor/rules/agentinit-zustand.mdc' },
      {
        kind: 'missing',
        severity: 'error',
        path: '.cursor/rules/agentinit-zustand.mdc',
        message: '.cursor/rules/agentinit-zustand.mdc is missing.',
        fix: FIX,
      },
    ],
    [
      'missing file that would hold a block',
      { kind: 'create', path: 'AGENTS.md', blockId: 'core' },
      {
        kind: 'missing',
        severity: 'error',
        path: 'AGENTS.md#core',
        message: 'AGENTS.md is missing.',
        fix: FIX,
      },
    ],
    [
      'missing managed block',
      { kind: 'conflict-edited', path: 'AGENTS.md', blockId: 'core', blockMissing: true },
      {
        kind: 'missing',
        severity: 'error',
        path: 'AGENTS.md#core',
        message: 'AGENTS.md is missing managed block "core".',
        fix: FIX,
      },
    ],
    [
      'file edited by hand',
      { kind: 'conflict-edited', path: '.cursor/rules/agentinit-zustand.mdc' },
      {
        kind: 'edited',
        severity: 'error',
        path: '.cursor/rules/agentinit-zustand.mdc',
        message: '.cursor/rules/agentinit-zustand.mdc was edited by hand.',
        fix: EDITED_RULE_FIX,
      },
    ],
    [
      'workflow edited by hand',
      { kind: 'conflict-edited', path: '.cursor/commands/new-feature.md' },
      {
        kind: 'edited',
        severity: 'error',
        path: '.cursor/commands/new-feature.md',
        message: '.cursor/commands/new-feature.md was edited by hand.',
        fix: editedFix({ path: '.cursor/commands/new-feature.md' }),
      },
    ],
    [
      'block edited by hand',
      { kind: 'conflict-edited', path: 'AGENTS.md', blockId: 'core' },
      {
        kind: 'edited',
        severity: 'error',
        path: 'AGENTS.md#core',
        message: 'AGENTS.md managed block "core" was edited by hand.',
        fix: EDITED_BLOCK_FIX,
      },
    ],
    [
      'generated content out of date',
      { kind: 'update', path: 'AGENTS.md', blockId: 'core' },
      {
        kind: 'outdated',
        severity: 'error',
        path: 'AGENTS.md#core',
        message: 'AGENTS.md managed block "core" does not match the generated rules.',
        fix: FIX,
      },
    ],
    [
      'unmanaged file',
      { kind: 'conflict-unmanaged', path: 'CLAUDE.md' },
      {
        kind: 'unmanaged',
        severity: 'error',
        path: 'CLAUDE.md',
        message: 'CLAUDE.md is not managed.',
        fix: FIX,
      },
    ],
    [
      'unrecorded managed block on an existing file',
      { kind: 'conflict-unmanaged', path: 'AGENTS.md', blockId: 'core' },
      {
        kind: 'missing',
        severity: 'error',
        path: 'AGENTS.md#core',
        message: 'AGENTS.md is missing managed block "core".',
        fix: FIX,
      },
    ],
    [
      'stale owned file',
      { kind: 'delete-stale', path: '.cursor/rules/agentinit-zustand.mdc' },
      {
        kind: 'stale',
        severity: 'error',
        path: '.cursor/rules/agentinit-zustand.mdc',
        message: '.cursor/rules/agentinit-zustand.mdc is no longer generated.',
        fix: FIX,
      },
    ],
  ])('%s', (_name, change, expected) => {
    expect(checkChanges([change], SAME_VERSIONS, EMPTY_MANIFEST_FILES)).toEqual([expected]);
  });

  it('warns on leftover Windsurf workflows when CLI versions differ', () => {
    const path = '.windsurf/workflows/new-feature.md';
    const versions: DoctorCliVersions = { running: '0.3.0', manifest: '0.2.0' };
    expect(checkChanges([{ kind: 'delete-stale', path }], versions, new Set([path]))).toEqual([
      {
        kind: 'stale',
        severity: 'warning',
        path,
        message: `${path} is a leftover workflow from agentinit 0.2.0 and is no longer generated.`,
        fix: 'npx @agentinit/cli@0.3.0 init',
      },
    ]);
  });

  it('warns on leftover Copilot prompt files when CLI versions differ', () => {
    const path = '.github/prompts/new-feature.prompt.md';
    const versions: DoctorCliVersions = { running: '0.3.0', manifest: '0.2.0' };
    expect(checkChanges([{ kind: 'delete-stale', path }], versions, new Set([path]))).toEqual([
      {
        kind: 'stale',
        severity: 'warning',
        path,
        message: `${path} is a leftover workflow from agentinit 0.2.0 and is no longer generated.`,
        fix: 'npx @agentinit/cli@0.3.0 init',
      },
    ]);
  });

  it('errors on leftover Copilot prompt files when CLI versions match', () => {
    const path = '.github/prompts/new-feature.prompt.md';
    expect(checkChanges([{ kind: 'delete-stale', path }], SAME_VERSIONS, new Set([path]))).toEqual([
      {
        kind: 'stale',
        severity: 'error',
        path,
        message: `${path} is no longer generated.`,
        fix: FIX,
      },
    ]);
  });

  it('errors on leftover Windsurf workflows when CLI versions match', () => {
    const path = '.windsurf/workflows/new-feature.md';
    expect(checkChanges([{ kind: 'delete-stale', path }], SAME_VERSIONS, new Set([path]))).toEqual([
      {
        kind: 'stale',
        severity: 'error',
        path,
        message: `${path} is no longer generated.`,
        fix: FIX,
      },
    ]);
  });

  it('skips unchanged files', () => {
    expect(
      checkChanges(
        [{ kind: 'unchanged', path: 'AGENTS.md', blockId: 'core' }],
        SAME_VERSIONS,
        EMPTY_MANIFEST_FILES,
      ),
    ).toEqual([]);
  });

  it('reports rules-update when the running CLI is newer than the manifest', () => {
    expect(
      checkChanges(
        [{ kind: 'update', path: 'AGENTS.md', blockId: 'core' }],
        { running: '0.1.1', manifest: '0.1.0' },
        EMPTY_MANIFEST_FILES,
      ),
    ).toEqual([
      {
        kind: 'rules-update',
        severity: 'warning',
        path: 'AGENTS.md#core',
        message:
          'AGENTS.md managed block "core" was generated by agentinit 0.1.0. agentinit 0.1.1 generates different rules.',
        fix: 'npx @agentinit/cli@0.1.1 init',
      },
    ]);
  });

  it('reports rules-update when the running CLI is older than the manifest', () => {
    expect(
      checkChanges(
        [{ kind: 'update', path: '.cursor/rules/agentinit-zustand.mdc' }],
        { running: '0.1.1', manifest: '0.2.0' },
        EMPTY_MANIFEST_FILES,
      ),
    ).toEqual([
      {
        kind: 'rules-update',
        severity: 'warning',
        path: '.cursor/rules/agentinit-zustand.mdc',
        message: '.cursor/rules/agentinit-zustand.mdc was generated by a newer agentinit (0.2.0).',
        fix: 'Run doctor with `@agentinit/cli@0.2.0` or newer.',
      },
    ]);
  });

  it('treats an invalid manifest cliVersion as a rules-update', () => {
    expect(
      checkChanges(
        [{ kind: 'update', path: 'ARCHITECTURE.md' }],
        { running: '0.1.0', manifest: 'not-a-version' },
        EMPTY_MANIFEST_FILES,
      ),
    ).toEqual([
      {
        kind: 'rules-update',
        severity: 'warning',
        path: 'ARCHITECTURE.md',
        message:
          'ARCHITECTURE.md was generated by agentinit not-a-version. agentinit 0.1.0 generates different rules.',
        fix: 'npx @agentinit/cli@0.1.0 init',
      },
    ]);
  });

  it('keeps edited as an error when cli versions differ', () => {
    expect(
      checkChanges(
        [{ kind: 'conflict-edited', path: '.cursor/rules/agentinit-zustand.mdc' }],
        { running: '0.1.1', manifest: '0.1.0' },
        EMPTY_MANIFEST_FILES,
      ),
    ).toEqual([
      {
        kind: 'edited',
        severity: 'error',
        path: '.cursor/rules/agentinit-zustand.mdc',
        message: '.cursor/rules/agentinit-zustand.mdc was edited by hand.',
        fix: EDITED_RULE_FIX,
      },
    ]);
  });

  it('warns with missing when an unrecorded path is planned under a different CLI version', () => {
    const versions: DoctorCliVersions = { running: '0.2.0', manifest: '0.1.0' };
    const path = '.claude/skills/agentinit-customize/SKILL.md';
    expect(checkChanges([{ kind: 'create', path }], versions, EMPTY_MANIFEST_FILES)).toEqual([
      {
        kind: 'missing',
        severity: 'warning',
        path,
        message: `${path} is new in agentinit 0.2.0 and hasn't been generated yet.`,
        fix: 'npx @agentinit/cli@0.2.0 init',
      },
    ]);
  });

  it('errors with missing when the same unrecorded path is planned under matching CLI versions', () => {
    const path = '.claude/skills/agentinit-customize/SKILL.md';
    expect(checkChanges([{ kind: 'create', path }], SAME_VERSIONS, EMPTY_MANIFEST_FILES)).toEqual([
      {
        kind: 'missing',
        severity: 'error',
        path,
        message: `${path} is missing.`,
        fix: FIX,
      },
    ]);
  });

  it('errors with missing when a recorded file is deleted even if CLI versions differ', () => {
    const path = '.cursor/rules/agentinit-zustand.mdc';
    const versions: DoctorCliVersions = { running: '0.2.0', manifest: '0.1.0' };
    expect(checkChanges([{ kind: 'create', path }], versions, new Set([path]))).toEqual([
      {
        kind: 'missing',
        severity: 'error',
        path,
        message: `${path} is missing.`,
        fix: FIX,
      },
    ]);
  });

  it('warns with missing for an unrecorded managed block under a different CLI version', () => {
    // Production shape: classifyBlock emits conflict-unmanaged when the block
    // is absent and the key was never in manifest.files.
    const versions: DoctorCliVersions = { running: '0.2.0', manifest: '0.1.0' };
    expect(
      checkChanges(
        [{ kind: 'conflict-unmanaged', path: 'AGENTS.md', blockId: 'core' }],
        versions,
        EMPTY_MANIFEST_FILES,
      ),
    ).toEqual([
      {
        kind: 'missing',
        severity: 'warning',
        path: 'AGENTS.md#core',
        message:
          'AGENTS.md managed block "core" is new in agentinit 0.2.0 and hasn\'t been generated yet.',
        fix: 'npx @agentinit/cli@0.2.0 init',
      },
    ]);
  });

  it('tells the user to upgrade doctor when a missing path is expected under a newer CLI', () => {
    const versions: DoctorCliVersions = { running: '0.1.0', manifest: '0.2.0' };
    const path = '.claude/skills/agentinit-customize/SKILL.md';
    expect(checkChanges([{ kind: 'create', path }], versions, EMPTY_MANIFEST_FILES)).toEqual([
      {
        kind: 'missing',
        severity: 'warning',
        path,
        message: `${path} is expected under a newer agentinit (0.2.0).`,
        fix: 'Run doctor with `@agentinit/cli@0.2.0` or newer.',
      },
    ]);
  });
});

describe('editedFix', () => {
  it.each([
    [
      'managed block',
      { path: 'AGENTS.md', blockId: 'core' },
      'Move your text outside the agentinit markers in AGENTS.md, then run `npx @agentinit/cli init`.',
    ],
    [
      'rule file',
      { path: '.cursor/rules/agentinit-zustand.mdc' },
      'Run `npx @agentinit/cli init` and choose Backup & replace, or exclude zustand under Customize.',
    ],
    [
      'workflow file',
      { path: '.windsurf/workflows/refactor.md' },
      'Run `npx @agentinit/cli init` and choose Backup & replace, or pass `--no-workflows`.',
    ],
  ] as const)('%s has no markdown emphasis', (_name, change, expected) => {
    const fix = editedFix(change);
    expect(fix).toBe(expected);
    expect(fix).not.toContain('*');
  });
});

describe('cliVersionsDiffer', () => {
  it.each<[string, DoctorCliVersions, boolean]>([
    ['equal versions', { running: '0.1.0', manifest: '0.1.0' }, false],
    ['semver-equal with build metadata', { running: '0.1.0', manifest: '0.1.0+build' }, false],
    ['running newer', { running: '0.1.1', manifest: '0.1.0' }, true],
    ['running older', { running: '0.1.0', manifest: '0.2.0' }, true],
    ['invalid manifest', { running: '0.1.0', manifest: 'latest' }, true],
    ['invalid running', { running: 'dev', manifest: '0.1.0' }, true],
  ])('%s', (_name, versions, expected) => {
    expect(cliVersionsDiffer(versions)).toBe(expected);
  });
});

describe('checkUnselected', () => {
  it('errors when CLI versions match', () => {
    expect(checkUnselected([{ id: 'zustand', name: 'Zustand' }], SAME_VERSIONS)).toEqual([
      {
        kind: 'unselected',
        severity: 'error',
        message: 'Zustand (zustand) matches this project and is not selected.',
        fix: FIX,
      },
    ]);
  });

  it('warns when the manifest was written by an older CLI', () => {
    const versions: DoctorCliVersions = { running: '0.2.0', manifest: '0.1.0' };
    expect(checkUnselected([{ id: 'zustand', name: 'Zustand' }], versions)).toEqual([
      {
        kind: 'unselected',
        severity: 'warning',
        message:
          'Zustand (zustand) matches this project but was not selected under agentinit 0.1.0.',
        fix: 'npx @agentinit/cli@0.2.0 init',
      },
    ]);
  });

  it('tells the user to upgrade doctor when the manifest is from a newer CLI', () => {
    const versions: DoctorCliVersions = { running: '0.1.0', manifest: '0.2.0' };
    expect(checkUnselected([{ id: 'zustand', name: 'Zustand' }], versions)).toEqual([
      {
        kind: 'unselected',
        severity: 'warning',
        message: 'Zustand (zustand) matches this project under a newer agentinit (0.2.0).',
        fix: 'Run doctor with `@agentinit/cli@0.2.0` or newer.',
      },
    ]);
  });

  it('warns when either CLI version is not valid semver', () => {
    const versions: DoctorCliVersions = { running: '0.1.0', manifest: 'latest' };
    expect(checkUnselected([{ id: 'react', name: 'React' }], versions)).toEqual([
      {
        kind: 'unselected',
        severity: 'warning',
        message: 'React (react) matches this project but was not selected under agentinit latest.',
        fix: 'npx @agentinit/cli@0.1.0 init',
      },
    ]);
  });
});

describe('checkFragmentPackages', () => {
  it('reports a selected fragment whose package is gone', () => {
    expect(checkFragmentPackages([zustand], {})).toEqual([
      {
        kind: 'package-removed',
        severity: 'error',
        message: 'Zustand (zustand) is selected, but zustand is not in the project.',
        fix: FIX,
      },
    ]);
  });

  it.each([
    ['3.7.0', 'Zustand (zustand) is selected, but zustand@3.7.0 is outside >=4.4.3.'],
    ['4.4.2', 'Zustand (zustand) is selected, but zustand@4.4.2 is outside >=4.4.3.'],
  ])('reports a selected fragment whose version left appliesTo (%s)', (version, message) => {
    expect(checkFragmentPackages([zustand], { zustand: version })).toEqual([
      {
        kind: 'unsupported-version',
        severity: 'error',
        message,
        fix: FIX,
      },
    ]);
  });

  it.each([
    ['in range (v5)', { zustand: '5.0.0' }],
    ['in range (v4.4.3+)', { zustand: '4.4.3' }],
    ['in range (v4.5)', { zustand: '4.5.0' }],
    ['unknown version', { zustand: null }],
  ])('stays quiet when the package is %s', (_name, packages) => {
    expect(checkFragmentPackages([zustand], packages)).toEqual([]);
  });

  it('checks an appliesTo package that detection does not require', () => {
    expect(
      checkFragmentPackages(
        [
          {
            id: 'tailwind',
            name: 'Tailwind CSS',
            packages: ['tailwindcss'],
            appliesTo: { tailwindcss: '>=4', typescript: '>=5' },
          },
        ],
        { tailwindcss: '4.1.0', typescript: '4.9.0' },
      ),
    ).toEqual([
      {
        kind: 'unsupported-version',
        severity: 'error',
        message: 'Tailwind CSS (tailwind) is selected, but typescript@4.9.0 is outside >=5.',
        fix: FIX,
      },
    ]);
  });

  it('does not treat a marker-only fragment as a removed package', () => {
    expect(
      checkFragmentPackages([{ id: 'shadcn', name: 'shadcn/ui', packages: [], appliesTo: {} }], {}),
    ).toEqual([]);
  });
});

describe('checkAlwaysOn', () => {
  it('reports always-on content over the 1,500 token budget', () => {
    expect(checkAlwaysOn([{ kind: 'always-on-tokens', tokens: 1501, limit: 1500 }])).toEqual([
      {
        kind: 'always-on-tokens',
        severity: 'warning',
        message: 'Always-on content is 1,501 tokens, over the 1,500 token budget.',
        fix: 'Reduce always-on rules below 1,500 tokens.',
      },
    ]);
  });

  it('names the project-domain block when domainTokens are present', () => {
    expect(
      checkAlwaysOn([{ kind: 'always-on-tokens', tokens: 1600, limit: 1500, domainTokens: 200 }]),
    ).toEqual([
      {
        kind: 'always-on-tokens',
        severity: 'warning',
        message:
          'Always-on content is 1,600 tokens (including 200 in the project-domain block), over the 1,500 token budget.',
        fix: 'Reduce always-on rules below 1,500 tokens.',
      },
    ]);
  });

  it('stays quiet when the plan has no budget warning', () => {
    expect(checkAlwaysOn([])).toEqual([]);
  });
});

describe('checkLegacy', () => {
  it.each(['.cursorrules', '.windsurfrules'])('reports %s', (filePath) => {
    expect(checkLegacy([filePath])).toEqual([
      {
        kind: 'legacy-file',
        severity: 'warning',
        path: filePath,
        message: `${filePath} still loads alongside the new rules.`,
        fix: `Remove ${filePath} if you no longer need it.`,
      },
    ]);
  });
});

describe('checkFragmentUpdates', () => {
  it('stays quiet when versions match', () => {
    expect(
      checkFragmentUpdates({ zustand: '1.0.0', nextjs: '1.2.0' }, { zustand: '1.0.0', nextjs: '1.2.0' }),
    ).toEqual([]);
  });

  it('reports a warning per bumped version with an update fix', () => {
    expect(
      checkFragmentUpdates({ zustand: '1.0.0', nextjs: '1.2.0' }, { zustand: '1.1.0', nextjs: '1.2.0' }),
    ).toEqual([
      {
        kind: 'fragment-update',
        severity: 'warning',
        message: 'zustand 1.0.0 → 1.1.0',
        fix: UPDATE_FIX,
      },
    ]);
  });

  it('ignores added and removed ids', () => {
    expect(
      checkFragmentUpdates({ zustand: '1.0.0' }, { nextjs: '1.2.0' }),
    ).toEqual([]);
  });

  it('sorts multiple bumps by id', () => {
    expect(
      checkFragmentUpdates(
        { zustand: '1.0.0', nextjs: '1.0.0' },
        { zustand: '1.1.0', nextjs: '1.2.0' },
      ),
    ).toEqual([
      {
        kind: 'fragment-update',
        severity: 'warning',
        message: 'nextjs 1.0.0 → 1.2.0',
        fix: UPDATE_FIX,
      },
      {
        kind: 'fragment-update',
        severity: 'warning',
        message: 'zustand 1.0.0 → 1.1.0',
        fix: UPDATE_FIX,
      },
    ]);
  });
});

describe('doctorReport', () => {
  it('is ok when there are only warnings', () => {
    const issues = checkLegacy(['.cursorrules']);
    expect(doctorReport(issues)).toEqual({ ok: true, issues, notices: [] });
  });

  it('is not ok when any issue is an error', () => {
    const issues = [...checkLegacy(['.cursorrules']), notInitializedIssue()];
    expect(doctorReport(issues).ok).toBe(false);
  });

  it('is not ok under strict when there are only warnings', () => {
    const issues = checkLegacy(['.cursorrules']);
    expect(doctorReport(issues, [], { strict: true })).toEqual({
      ok: false,
      issues,
      notices: [],
    });
    expect(issues.every((next) => next.severity === 'warning')).toBe(true);
  });
});

describe('doctorChecklist', () => {
  it('lists seven passing checks when there are no issues', () => {
    expect(doctorChecklist([])).toEqual([
      { id: 'manifest', label: 'manifest', ok: true, issues: [] },
      { id: 'managed-files', label: 'managed files', ok: true, issues: [] },
      { id: 'fragment-versions', label: 'fragment versions', ok: true, issues: [] },
      { id: 'detected-packages', label: 'detected packages', ok: true, issues: [] },
      { id: 'package-versions', label: 'package versions', ok: true, issues: [] },
      { id: 'token-budget', label: 'token budget', ok: true, issues: [] },
      { id: 'legacy-files', label: 'legacy files', ok: true, issues: [] },
    ]);
  });

  it('lists only the failed manifest check when not initialized', () => {
    expect(doctorChecklist([notInitializedIssue()])).toEqual([
      {
        id: 'manifest',
        label: 'manifest',
        ok: false,
        issues: [notInitializedIssue()],
      },
    ]);
  });

  it('lists only the failed manifest check when the manifest is invalid', () => {
    const invalid = manifestInvalidIssue('.agentinit/manifest.json: invalid JSON.', RECOVER);
    expect(doctorChecklist([invalid])).toEqual([
      {
        id: 'manifest',
        label: 'manifest',
        ok: false,
        issues: [invalid],
      },
    ]);
  });

  it('attaches failing issues under the matching check', () => {
    const missing = {
      kind: 'missing' as const,
      severity: 'error' as const,
      path: 'AGENTS.md',
      message: 'AGENTS.md is missing.',
      fix: FIX,
    };
    const checks = doctorChecklist([missing]);
    expect(checks.find((check) => check.id === 'managed-files')).toMatchObject({
      ok: false,
      issues: [missing],
    });
    expect(checks.filter((check) => check.ok)).toHaveLength(6);
  });

  it('attaches fragment-update under fragment versions', () => {
    const bumped = checkFragmentUpdates({ zustand: '1.0.0' }, { zustand: '1.1.0' });
    const checks = doctorChecklist(bumped);
    expect(checks.find((check) => check.id === 'fragment-versions')).toMatchObject({
      ok: false,
      issues: bumped,
    });
    expect(checks.find((check) => check.id === 'managed-files')).toMatchObject({ ok: true });
  });
});

describe('issuesFoundMessage', () => {
  it.each([
    [1, 0, '1 error found.'],
    [2, 0, '2 errors found.'],
    [0, 1, '1 warning found.'],
    [0, 2, '2 warnings found.'],
    [1, 1, '1 error, 1 warning found.'],
    [2, 3, '2 errors, 3 warnings found.'],
    [0, 0, 'No issues found.'],
  ])('formats %i errors and %i warnings', (errors, warnings, message) => {
    expect(issuesFoundMessage(errors, warnings)).toBe(message);
  });
});

describe('countBySeverity', () => {
  it('counts errors and warnings separately', () => {
    expect(
      countBySeverity([
        notInitializedIssue(),
        ...checkLegacy(['.cursorrules']),
        ...checkAlwaysOn([{ kind: 'always-on-tokens', tokens: 1501, limit: 1500 }]),
      ]),
    ).toEqual({ errors: 1, warnings: 2 });
  });
});

describe('formatDoctorReport', () => {
  it('prints a clean project as no issues', () => {
    expect(formatDoctorReport([])).toBe('No issues found.');
  });

  it('prints the not-initialized title once', () => {
    expect(formatDoctorReport([notInitializedIssue()])).toBe(`Not initialized
  Fix: ${FIX}`);
  });

  it('groups issues and prints a fix for each one', () => {
    const issues = collectDoctorIssues({
      initialized: true,
      changes: [
        { kind: 'create', path: 'AGENTS.md' },
        { kind: 'create', path: 'ARCHITECTURE.md' },
        { kind: 'conflict-edited', path: '.cursor/rules/agentinit-zustand.mdc' },
      ],
      unselected: [],
      fragments: [],
      packages: {},
      warnings: [],
      legacyFiles: [],
      cliVersions: SAME_VERSIONS,
      manifestFiles: EMPTY_MANIFEST_FILES,
    });
    expect(formatDoctorReport(issues)).toBe(`Missing
  AGENTS.md is missing.
    Fix: ${FIX}
  ARCHITECTURE.md is missing.
    Fix: ${FIX}

Edited
  .cursor/rules/agentinit-zustand.mdc was edited by hand.
    Fix: ${EDITED_RULE_FIX}`);
  });
});

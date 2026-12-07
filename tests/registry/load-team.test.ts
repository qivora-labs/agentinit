import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { afterEach, describe, expect, it } from 'vitest';
import { isOwnedPath } from '../../src/owned-paths.js';
import { createRegistry, loadRegistry } from '../../src/registry/load.js';
import {
  loadMergedRegistry,
  loadTeamFragments,
  TEAM_FRAGMENTS_DIR,
  validateAndMergeTeamRegistry,
} from '../../src/registry/load-team.js';
import { mergeRegistries } from '../../src/registry/merge.js';
import { parseFragment } from '../../src/registry/parse.js';

const SAMPLE = fileURLToPath(new URL('../fixtures/registry-sample', import.meta.url));
const TODAY = '2026-10-28';
const TS_ONLY = '<!-- agentinit:typescript-only -->';
const RULE_BODY = [TS_ONLY, '- **ALWAYS** keep team boundaries.', '', '```ts', 'const ok = true;', '```'].join(
  '\n',
);
const WORKFLOW_BODY = [
  '## Purpose',
  'Do the work.',
  '',
  '## Input',
  'A name.',
  '',
  '## Steps',
  'Follow the plan.',
  '',
  '## Output',
  'A summary.',
  '',
  '## Guardrails',
  'Stop when unsure.',
].join('\n');

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(directories.splice(0).map(async (dir) => rm(dir, { recursive: true, force: true })));
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'agentinit-team-'));
  directories.push(dir);
  return dir;
}

function teamRule(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'team-rule',
    name: 'Team Rule',
    category: 'library',
    version: '1.0.0',
    order: 40,
    description: 'A team fragment.',
    scope: 'always',
    ...overrides,
  };
}

function teamWorkflow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'team-flow',
    name: 'Team Flow',
    category: 'workflow',
    version: '1.0.0',
    order: 50,
    description: 'A team workflow.',
    ...overrides,
  };
}

async function writeTeamFragment(
  root: string,
  fileName: string,
  data: Record<string, unknown>,
  body: string,
): Promise<void> {
  const file = path.join(root, ...TEAM_FRAGMENTS_DIR.split('/'), fileName);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `---\n${stringify(data)}---\n${body}\n`);
}

describe('loadTeamFragments', () => {
  it('returns an empty list when the fragments folder is missing', async () => {
    const root = await tempDir();
    const loaded = await loadTeamFragments(root);
    expect(loaded).toEqual({ fragments: [], errors: [] });
  });

  it('loads a valid rule fragment without sources or verifiedAt', async () => {
    const root = await tempDir();
    await writeTeamFragment(root, 'team-rule.md', teamRule(), RULE_BODY);

    const loaded = await loadTeamFragments(root);
    expect(loaded.errors).toEqual([]);
    expect(loaded.fragments).toHaveLength(1);
    const fragment = loaded.fragments[0];
    expect(fragment?.meta.id).toBe('team-rule');
    expect(fragment?.source).toBe('team');
    expect(fragment?.sourcePath).toBe('.agentinit/fragments/team-rule.md');
    expect(fragment?.meta.sources).toBeUndefined();
    expect(fragment?.meta.verifiedAt).toBeUndefined();
  });

  it('loads a valid workflow fragment', async () => {
    const root = await tempDir();
    await writeTeamFragment(root, 'team-flow.md', teamWorkflow(), WORKFLOW_BODY);

    const loaded = await loadTeamFragments(root);
    expect(loaded.errors).toEqual([]);
    expect(loaded.fragments.map((fragment) => fragment.meta.id)).toEqual(['team-flow']);
    expect(loaded.fragments[0]?.meta.category).toBe('workflow');
  });

  it('reports a schema error with the project-relative path', async () => {
    const root = await tempDir();
    await writeTeamFragment(root, 'bad.md', teamRule({ id: 'Bad_Id' }), RULE_BODY);

    const loaded = await loadTeamFragments(root);
    expect(loaded.fragments).toEqual([]);
    expect(loaded.errors).toEqual([
      {
        path: '.agentinit/fragments/bad.md',
        message: 'id: must be kebab-case',
      },
    ]);
  });

  it('reports colliding ids inside the team folder', async () => {
    const root = await tempDir();
    await writeTeamFragment(root, 'other.md', teamRule({ id: 'shared', name: 'A' }), RULE_BODY);
    await writeTeamFragment(root, 'shared.md', teamRule({ id: 'shared', name: 'B' }), RULE_BODY);

    const loaded = await loadTeamFragments(root);
    expect(loaded.fragments).toEqual([]);
    expect(loaded.errors).toEqual([
      {
        path: '.agentinit/fragments/other.md',
        message: 'file name "other.md" does not match id "shared"',
      },
      {
        path: '.agentinit/fragments/other.md',
        message: 'duplicate id "shared"',
      },
      {
        path: '.agentinit/fragments/shared.md',
        message: 'duplicate id "shared" (first seen at .agentinit/fragments/other.md)',
      },
    ]);
  });

  it('reports a file name that does not match the id', async () => {
    const root = await tempDir();
    await writeTeamFragment(root, 'wrong.md', teamRule({ id: 'team-rule' }), RULE_BODY);

    const loaded = await loadTeamFragments(root);
    expect(loaded.fragments).toEqual([]);
    expect(loaded.errors).toEqual([
      {
        path: '.agentinit/fragments/wrong.md',
        message: 'file name "wrong.md" does not match id "team-rule"',
      },
    ]);
  });

  it('refuses a fragment symlink that points outside the project', async () => {
    const root = await tempDir();
    const outside = await tempDir();
    const secret = path.join(outside, 'secret.md');
    await writeFile(secret, `---\n${stringify(teamRule())}---\n${RULE_BODY}\n`);
    const fragmentsDir = path.join(root, ...TEAM_FRAGMENTS_DIR.split('/'));
    await mkdir(fragmentsDir, { recursive: true });
    await symlink(secret, path.join(fragmentsDir, 'team-rule.md'));

    await expect(loadTeamFragments(root)).rejects.toThrow(
      /outside the project: \.agentinit\/fragments\/team-rule\.md/,
    );
  });

  it('refuses a fragments directory symlink that points outside the project', async () => {
    const root = await tempDir();
    const outside = await tempDir();
    await writeFile(path.join(outside, 'team-rule.md'), `---\n${stringify(teamRule())}---\n${RULE_BODY}\n`);
    await mkdir(path.join(root, '.agentinit'), { recursive: true });
    await symlink(outside, path.join(root, '.agentinit', 'fragments'));

    await expect(loadTeamFragments(root)).rejects.toThrow(/outside the project: \.agentinit\/fragments/);
  });

  it('refuses a broken fragment symlink', async () => {
    const root = await tempDir();
    const fragmentsDir = path.join(root, ...TEAM_FRAGMENTS_DIR.split('/'));
    await mkdir(fragmentsDir, { recursive: true });
    await symlink(path.join(root, 'missing-target.md'), path.join(fragmentsDir, 'team-rule.md'));

    await expect(loadTeamFragments(root)).rejects.toThrow(
      /\.agentinit\/fragments\/team-rule\.md: it is a broken symlink/,
    );
  });

  it('loads a fragment symlink whose target stays inside the project', async () => {
    const root = await tempDir();
    const target = path.join(root, 'team-rule.md');
    await writeFile(target, `---\n${stringify(teamRule())}---\n${RULE_BODY}\n`);
    const fragmentsDir = path.join(root, ...TEAM_FRAGMENTS_DIR.split('/'));
    await mkdir(fragmentsDir, { recursive: true });
    await symlink(target, path.join(fragmentsDir, 'team-rule.md'));

    const loaded = await loadTeamFragments(root);
    expect(loaded.errors).toEqual([]);
    expect(loaded.fragments.map((fragment) => fragment.meta.id)).toEqual(['team-rule']);
  });
});

describe('validateAndMergeTeamRegistry / mergeRegistries', () => {
  it('replaces a bundled fragment by id and records replaces', async () => {
    const bundled = await loadRegistry(SAMPLE);
    const team = [
      parseFragment(
        `---\n${stringify(teamRule({ id: 'zustand', name: 'Team Zustand' }))}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/zustand.md',
        { source: 'team' },
      ),
    ];

    const result = validateAndMergeTeamRegistry(bundled, team, TODAY);
    expect(result.errors).toEqual([]);
    const zustand = result.registry.byId.get('zustand');
    expect(zustand?.source).toBe('team');
    expect(zustand?.replaces).toBe('zustand');
    expect(zustand?.meta.name).toBe('Team Zustand');
    expect(bundled.byId.get('zustand')?.meta.name).not.toBe('Team Zustand');
  });

  it('reports a missing required section as a readable error', () => {
    const bundled = createRegistry([]);
    const team = [
      parseFragment(
        `---\n${stringify(teamWorkflow())}---\n## Purpose\nOnly purpose.\n`,
        '.agentinit/fragments/team-flow.md',
        { source: 'team' },
      ),
    ];

    const result = validateAndMergeTeamRegistry(bundled, team, TODAY);
    expect(result.team).toEqual([]);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        {
          path: '.agentinit/fragments/team-flow.md',
          message: 'missing "## Input" section',
        },
      ]),
    );
  });

  it('reports a dangling requires against the merged id set', () => {
    const bundled = createRegistry([]);
    const team = [
      parseFragment(
        `---\n${stringify(teamRule({ requires: ['missing-dep'] }))}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/team-rule.md',
        { source: 'team' },
      ),
    ];

    const result = validateAndMergeTeamRegistry(bundled, team, TODAY);
    expect(result.team).toEqual([]);
    expect(result.registry.byId.has('team-rule')).toBe(false);
    expect(result.errors).toEqual([
      {
        path: '.agentinit/fragments/team-rule.md',
        message: 'requires: unknown id "missing-dep"',
      },
    ]);
  });

  it('keeps the bundled fragment when a replacing team fragment has a dangling requires', async () => {
    const bundled = await loadRegistry(SAMPLE);
    const originalName = bundled.byId.get('zustand')?.meta.name;
    const team = [
      parseFragment(
        `---\n${stringify(
          teamRule({ id: 'zustand', name: 'Broken Team Zustand', requires: ['missing-dep'] }),
        )}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/zustand.md',
        { source: 'team' },
      ),
    ];

    const result = validateAndMergeTeamRegistry(bundled, team, TODAY);
    expect(result.team).toEqual([]);
    expect(result.registry.byId.get('zustand')?.source).toBe('bundled');
    expect(result.registry.byId.get('zustand')?.meta.name).toBe(originalName);
    expect(result.errors).toEqual([
      {
        path: '.agentinit/fragments/zustand.md',
        message: 'requires: unknown id "missing-dep"',
      },
    ]);
  });

  it('drops a team fragment whose requires pointed at another rejected team id', () => {
    const bundled = createRegistry([]);
    const team = [
      parseFragment(
        `---\n${stringify(teamRule({ id: 'dep-lib', requires: ['missing-dep'] }))}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/dep-lib.md',
        { source: 'team' },
      ),
      parseFragment(
        `---\n${stringify(teamRule({ id: 'team-lib', requires: ['dep-lib'] }))}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/team-lib.md',
        { source: 'team' },
      ),
    ];

    const result = validateAndMergeTeamRegistry(bundled, team, TODAY);
    expect(result.team).toEqual([]);
    expect(result.registry.fragments).toEqual([]);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        {
          path: '.agentinit/fragments/dep-lib.md',
          message: 'requires: unknown id "missing-dep"',
        },
        {
          path: '.agentinit/fragments/team-lib.md',
          message: 'requires: unknown id "dep-lib"',
        },
      ]),
    );
  });

  it('skips the freshness warning for team fragments', () => {
    const bundled = createRegistry([]);
    const team = [
      parseFragment(
        `---\n${stringify(
          teamRule({ sources: ['https://example.com/docs'], verifiedAt: '2020-01-01' }),
        )}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/team-rule.md',
        { source: 'team' },
      ),
    ];

    const result = validateAndMergeTeamRegistry(bundled, team, TODAY);
    expect(result.errors).toEqual([]);
    expect(result.warnings.some((warning) => warning.message.includes('verifiedAt'))).toBe(false);
    expect(result.team).toHaveLength(1);
  });

  it('keeps a requires that resolves via a team replacement id', async () => {
    const bundled = await loadRegistry(SAMPLE);
    const team = [
      parseFragment(
        `---\n${stringify(
          teamRule({
            id: 'team-lib',
            requires: ['typescript-strict'],
          }),
        )}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/team-lib.md',
        { source: 'team' },
      ),
    ];

    const result = validateAndMergeTeamRegistry(bundled, team, TODAY);
    expect(result.errors).toEqual([]);
    expect(result.registry.byId.get('team-lib')?.source).toBe('team');
  });

  it('mergeRegistries alone tags replaces without content checks', async () => {
    const bundled = await loadRegistry(SAMPLE);
    const team = [
      parseFragment(
        `---\n${stringify(teamRule({ id: 'vitest', name: 'Team Vitest' }))}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/vitest.md',
        { source: 'team' },
      ),
    ];
    const merged = mergeRegistries(bundled, team);
    expect(merged.errors).toEqual([]);
    expect(merged.registry.byId.get('vitest')?.replaces).toBe('vitest');
  });

  it('mergeRegistries omits team fragments with unknown references', async () => {
    const bundled = await loadRegistry(SAMPLE);
    const team = [
      parseFragment(
        `---\n${stringify(teamRule({ id: 'zustand', requires: ['nope'] }))}---\n${RULE_BODY}\n`,
        '.agentinit/fragments/zustand.md',
        { source: 'team' },
      ),
    ];
    const merged = mergeRegistries(bundled, team);
    expect(merged.errors).toEqual([
      {
        path: '.agentinit/fragments/zustand.md',
        message: 'requires: unknown id "nope"',
      },
    ]);
    expect(merged.registry.byId.get('zustand')?.source).toBe('bundled');
  });
});

describe('loadMergedRegistry', () => {
  it('loads from disk and merges into the bundled registry', async () => {
    const root = await tempDir();
    await writeTeamFragment(root, 'team-rule.md', teamRule(), RULE_BODY);
    const bundled = await loadRegistry(SAMPLE);

    const result = await loadMergedRegistry(bundled, root, TODAY);
    expect(result.errors).toEqual([]);
    expect(result.registry.byId.get('team-rule')?.source).toBe('team');
    expect(result.registry.byId.has('zustand')).toBe(true);
  });
});

describe('team fragment output paths', () => {
  it('uses the same agentinit-<id> owned paths as bundled fragments', () => {
    const id = 'acme-domain';
    const rulePaths = [
      `.cursor/rules/agentinit-${id}.mdc`,
      `.claude/rules/agentinit-${id}.md`,
      `.windsurf/rules/agentinit-${id}.md`,
      `.github/instructions/agentinit-${id}.instructions.md`,
    ];
    for (const filePath of rulePaths) {
      expect(isOwnedPath(filePath), filePath).toBe(true);
    }
  });
});

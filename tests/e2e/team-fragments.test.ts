import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { stringify } from 'yaml';
import { afterEach, describe, expect, it } from 'vitest';
import { readManifest } from '../../src/io/manifest.js';
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles } from './project.js';
import pkg from '../../package.json' with { type: 'json' };

const temp = createTempProject('agentinit-team-cmd-');

afterEach(() => temp.cleanup());

const TEAM_RULE_BODY = [
  '<!-- agentinit:typescript-only -->',
  '## Boundary',
  'Team conventions for this repository.',
  '',
  '## Directives',
  '- **ALWAYS** keep team boundaries in generated rules.',
  '',
  '## Contract',
  '```ts',
  'const teamOk = true;',
  '```',
].join('\n');

async function writeTeamFragment(
  root: string,
  id: string,
  data: Record<string, unknown>,
  body: string = TEAM_RULE_BODY,
): Promise<void> {
  const file = path.join(root, '.agentinit', 'fragments', `${id}.md`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `---\n${stringify(data)}---\n${body}\n`);
}

function teamLibrary(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'team-conventions',
    name: 'Team Conventions',
    category: 'library',
    version: '1.0.0',
    order: 40,
    description: 'Project-local team conventions.',
    // Glob scope so each agent gets a rule file (always-on stays in AGENTS.md only).
    scope: 'glob',
    globs: ['{{src}}**/*.ts', '{{src}}**/*.tsx'],
    ...overrides,
  };
}

describe('team fragments in commands', () => {
  it('compiles a team rule to every selected agent target', async () => {
    const dir = await temp.copyFixture('next15-src');
    await writeTeamFragment(dir, 'team-conventions', teamLibrary());

    const listed = await runCli(['list', '--category', 'library', '--json', '--cwd', dir]);
    expect(listed.code).toBe(0);
    const entries = JSON.parse(listed.stdout) as { id: string; source: string }[];
    expect(entries.find((entry) => entry.id === 'team-conventions')).toEqual(
      expect.objectContaining({ id: 'team-conventions', source: 'team' }),
    );

    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/Including 1 team fragment/u);

    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-team-conventions.mdc');
    expect(files).toContain('.claude/rules/agentinit-team-conventions.md');
    expect(files).toContain('.windsurf/rules/agentinit-team-conventions.md');
    expect(files).toContain('.github/instructions/agentinit-team-conventions.instructions.md');

    const cursorRule = await readFile(
      path.join(dir, '.cursor/rules/agentinit-team-conventions.mdc'),
      'utf8',
    );
    expect(cursorRule).toContain('Team conventions for this repository');

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest?.selections.libraries).toContain('team-conventions');
    expect(manifest?.fragments['team-conventions']).toBe('1.0.0');
  });

  it('lists a team fragment that replaces a bundled id', async () => {
    const dir = await temp.copyFixture('next15-src');
    await writeTeamFragment(
      dir,
      'zustand',
      teamLibrary({
        id: 'zustand',
        name: 'Zustand (team)',
        description: 'Team override for Zustand.',
        scope: 'auto',
        globs: ['{{src}}**/stores/**/*.ts'],
        detect: { packages: ['zustand'] },
        appliesTo: { zustand: '>=4.4.3' },
      }),
    );

    const listed = await runCli(['list', '--category', 'library', '--json', '--cwd', dir]);
    expect(listed.code).toBe(0);
    const entries = JSON.parse(listed.stdout) as { id: string; source: string; name: string }[];
    const zustand = entries.find((entry) => entry.id === 'zustand');
    expect(zustand).toEqual(
      expect.objectContaining({
        id: 'zustand',
        name: 'Zustand (team)',
        source: 'replaces bundled',
      }),
    );

    const text = await runCli(['list', '--category', 'library', '--cwd', dir]);
    expect(text.code).toBe(0);
    expect(text.stdout).toContain('replaces bundled');
    expect(text.stdout).toContain('Zustand (team)');
  });

  it('exits 1 from init and reports team-fragment-invalid from doctor', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    await writeTeamFragment(dir, 'broken-team', {
      id: 'broken-team',
      name: 'Broken',
      category: 'library',
      version: 'not-semver',
      order: 40,
      description: 'Invalid version.',
      scope: 'glob',
      globs: ['{{src}}**/*.ts'],
    });

    const doctor = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(doctor.code).toBe(2);
    const report = JSON.parse(doctor.stdout) as {
      issues: { kind: string; path?: string; message: string }[];
    };
    expect(
      report.issues.some(
        (issue) =>
          issue.kind === 'team-fragment-invalid' &&
          issue.path === '.agentinit/fragments/broken-team.md',
      ),
    ).toBe(true);

    const init = await runCli(['init', '--yes', '--cwd', dir]);
    expect(init.code).toBe(1);
    expect(init.stderr).toContain('.agentinit/fragments/broken-team.md');
  });

  it('reports team-fragment-invalid from doctor when a selected team file becomes invalid', async () => {
    const dir = await temp.copyFixture('next15-src');
    await writeTeamFragment(dir, 'team-conventions', teamLibrary());
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    await writeTeamFragment(dir, 'team-conventions', {
      id: 'team-conventions',
      name: 'Broken',
      category: 'library',
      version: 'not-semver',
      order: 40,
      description: 'Invalid version after selection.',
      scope: 'glob',
      globs: ['{{src}}**/*.ts'],
    });

    const doctor = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(doctor.code).toBe(2);
    const report = JSON.parse(doctor.stdout) as {
      ok: boolean;
      issues: { kind: string; path?: string }[];
    };
    expect(report.ok).toBe(false);
    expect(
      report.issues.some(
        (issue) =>
          issue.kind === 'team-fragment-invalid' &&
          issue.path === '.agentinit/fragments/team-conventions.md',
      ),
    ).toBe(true);
    expect(doctor.stderr).not.toMatch(/Unknown fragment/u);
  });

  it('recovers when a selected team fragment file is deleted', async () => {
    const dir = await temp.copyFixture('next15-src');
    await writeTeamFragment(dir, 'team-conventions', teamLibrary());
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    await unlink(path.join(dir, '.agentinit', 'fragments', 'team-conventions.md'));

    const updated = await runCli(['update', '--yes', '--cwd', dir]);
    expect(updated.code).toBe(0);
    expect(updated.stdout + updated.stderr).toMatch(
      /Dropped selected fragment "team-conventions"/u,
    );

    const afterUpdate = await readManifest(dir, pkg.version);
    expect(afterUpdate?.selections.libraries).not.toContain('team-conventions');
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-team-conventions.mdc');
  });

  it('removes a selected team id after its file was deleted', async () => {
    const dir = await temp.copyFixture('next15-src');
    await writeTeamFragment(dir, 'team-conventions', teamLibrary());
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    await unlink(path.join(dir, '.agentinit', 'fragments', 'team-conventions.md'));

    const removed = await runCli(['remove', 'team-conventions', '--yes', '--cwd', dir]);
    expect(removed.code).toBe(0);
    expect(removed.stderr).not.toMatch(/Unknown fragment/u);

    const afterRemove = await readManifest(dir, pkg.version);
    expect(afterRemove?.selections.libraries).not.toContain('team-conventions');
    // Gone-from-registry ids are pruned from excluded on write; the sticky
    // selection is what mattered, and that is cleared.
    expect(afterRemove?.selections.excluded).not.toContain('team-conventions');
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-team-conventions.mdc');
  });

  it('reports outdated when a team fragment body changes after init', async () => {
    const dir = await temp.copyFixture('next15-src');
    await writeTeamFragment(dir, 'team-conventions', teamLibrary());
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    await writeTeamFragment(
      dir,
      'team-conventions',
      teamLibrary({ version: '1.0.0' }),
      [
        '<!-- agentinit:typescript-only -->',
        '## Boundary',
        'Edited team conventions.',
        '',
        '## Directives',
        '- **ALWAYS** keep the edited team rule in sync.',
        '',
        '## Contract',
        '```ts',
        'const edited = true;',
        '```',
      ].join('\n'),
    );

    const doctor = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(doctor.code).toBe(2);
    const report = JSON.parse(doctor.stdout) as { issues: { kind: string; path?: string }[] };
    expect(report.issues.some((issue) => issue.kind === 'outdated')).toBe(true);
  });

  it('adds and removes a team fragment id', async () => {
    const dir = await temp.copyFixture('next15-src');
    await writeTeamFragment(dir, 'team-conventions', teamLibrary());
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    expect(
      (await runCli(['remove', 'team-conventions', '--yes', '--cwd', dir])).code,
    ).toBe(0);
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-team-conventions.mdc');

    const afterRemove = await readManifest(dir, pkg.version);
    expect(afterRemove?.selections.libraries).not.toContain('team-conventions');
    expect(afterRemove?.selections.excluded).toContain('team-conventions');

    expect((await runCli(['add', 'team-conventions', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await listFiles(dir)).toContain('.cursor/rules/agentinit-team-conventions.mdc');

    const afterAdd = await readManifest(dir, pkg.version);
    expect(afterAdd?.selections.libraries).toContain('team-conventions');
    expect(afterAdd?.selections.excluded).not.toContain('team-conventions');
  });

  it('still completes remove --all when a team fragment file is invalid', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    await writeTeamFragment(dir, 'broken-team', {
      id: 'broken-team',
      name: 'Broken',
      category: 'library',
      version: 'not-semver',
      order: 40,
      description: 'Invalid version.',
      scope: 'glob',
      globs: ['{{src}}**/*.ts'],
    });

    const removed = await runCli(['remove', '--all', '--yes', '--cwd', dir]);
    expect(removed.code).toBe(0);
    expect(await listFiles(dir)).toContain('.agentinit/fragments/broken-team.md');
    expect(await listFiles(dir)).not.toContain('.agentinit/manifest.json');
  });
});

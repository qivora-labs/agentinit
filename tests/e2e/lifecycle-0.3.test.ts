import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { stringify } from 'yaml';
import { afterEach, describe, expect, it } from 'vitest';
import { contentHash } from '../../src/io/hash.js';
import { findBlocks } from '../../src/io/managed-block.js';
import { MANIFEST_PATH, readManifest } from '../../src/io/manifest.js';
import pkg from '../../package.json' with { type: 'json' };
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles } from './project.js';

const temp = createTempProject('agentinit-lifecycle-0.3-');

afterEach(() => temp.cleanup());

const DOMAIN_INNER = '## Billing\nNever invent invoice totals.\n';
const DOMAIN_BLOCK = `<!-- agentinit:begin id=project-domain -->\n${DOMAIN_INNER}<!-- agentinit:end id=project-domain -->\n`;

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

const TEAM_ZUSTAND_BODY = [
  '<!-- agentinit:typescript-only -->',
  '## Boundary',
  'Team override for Zustand stores.',
  '',
  '## Directives',
  '- **ALWAYS** keep team Zustand rules in generated output.',
  '',
  '## Contract',
  '```ts',
  'const teamZustand = true;',
  '```',
].join('\n');

interface DoctorIssue {
  kind: string;
  severity: string;
  path?: string;
  message: string;
}

interface DoctorReport {
  ok: boolean;
  issues: DoctorIssue[];
}

interface ManifestFile {
  cliVersion: string;
  fragments: Record<string, string>;
  files: Record<string, { sha256: string }>;
}

async function expectDoctorClean(dir: string): Promise<void> {
  const result = await runCli(['doctor', '--json', '--cwd', dir]);
  expect(result.code).toBe(0);
  const report = JSON.parse(result.stdout) as DoctorReport;
  expect(report.ok).toBe(true);
  expect(report.issues).toEqual([]);
}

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

async function readRawManifest(dir: string): Promise<ManifestFile> {
  return JSON.parse(await readFile(path.join(dir, MANIFEST_PATH), 'utf8')) as ManifestFile;
}

async function writeRawManifest(dir: string, manifest: ManifestFile): Promise<void> {
  await writeFile(path.join(dir, MANIFEST_PATH), `${JSON.stringify(manifest, null, 2)}\n`);
}

/** Prefer 0.2.0 once the running CLI is 0.3+; while package.json is still 0.2.0, use 0.1.0. */
function priorReleaseCliVersion(): string {
  return pkg.version === '0.2.0' ? '0.1.0' : '0.2.0';
}

describe('0.3 lifecycle acceptance', () => {
  it('keeps doctor clean across init → remove → add → update', async () => {
    const dir = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    await expectDoctorClean(dir);

    expect((await runCli(['remove', 'zustand', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-zustand.mdc');
    await expectDoctorClean(dir);

    expect((await runCli(['add', 'zustand', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await listFiles(dir)).toContain('.cursor/rules/agentinit-zustand.mdc');
    await expectDoctorClean(dir);

    expect((await runCli(['update', '--cwd', dir])).code).toBe(0);
    await expectDoctorClean(dir);
  });

  it('replaces a bundled id with a team fragment, then supports remove and add', async () => {
    const dir = await temp.copyFixture('next15-app');
    await writeTeamFragment(
      dir,
      'zustand',
      {
        id: 'zustand',
        name: 'Zustand (team)',
        category: 'library',
        version: '1.0.0',
        order: 40,
        description: 'Team override for Zustand.',
        scope: 'auto',
        globs: ['{{src}}**/stores/**/*.ts'],
        detect: { packages: ['zustand'] },
        appliesTo: { zustand: '>=4.4.3' },
      },
      TEAM_ZUSTAND_BODY,
    );

    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const cursorBefore = await readFile(
      path.join(dir, '.cursor/rules/agentinit-zustand.mdc'),
      'utf8',
    );
    expect(cursorBefore).toContain('Team override for Zustand stores');
    await expectDoctorClean(dir);

    expect((await runCli(['remove', 'zustand', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-zustand.mdc');
    const afterRemove = await readManifest(dir, pkg.version);
    expect(afterRemove?.selections.libraries).not.toContain('zustand');
    expect(afterRemove?.selections.excluded).toContain('zustand');
    await expectDoctorClean(dir);

    expect((await runCli(['add', 'zustand', '--yes', '--cwd', dir])).code).toBe(0);
    const cursorAfter = await readFile(
      path.join(dir, '.cursor/rules/agentinit-zustand.mdc'),
      'utf8',
    );
    expect(cursorAfter).toContain('Team override for Zustand stores');
    const afterAdd = await readManifest(dir, pkg.version);
    expect(afterAdd?.selections.libraries).toContain('zustand');
    expect(afterAdd?.selections.excluded).not.toContain('zustand');
    await expectDoctorClean(dir);
  });

  it('keeps a hand-written project-domain block across update, add, remove, and remove --all', async () => {
    const dir = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const agentsPath = path.join(dir, 'AGENTS.md');
    await writeFile(agentsPath, `${await readFile(agentsPath, 'utf8')}${DOMAIN_BLOCK}`);

    expect((await runCli(['update', '--cwd', dir])).code).toBe(0);
    expect(await readFile(agentsPath, 'utf8')).toContain(DOMAIN_INNER);

    expect((await runCli(['remove', 'zustand', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await readFile(agentsPath, 'utf8')).toContain(DOMAIN_INNER);

    expect((await runCli(['add', 'zustand', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await readFile(agentsPath, 'utf8')).toContain(DOMAIN_INNER);

    const domain = findBlocks(await readFile(agentsPath, 'utf8'), 'AGENTS.md').find(
      (block) => block.id === 'project-domain',
    );
    expect(domain?.inner).toBe(DOMAIN_INNER);

    expect((await runCli(['remove', '--all', '--yes', '--cwd', dir])).code).toBe(0);
    const afterAll = await readFile(agentsPath, 'utf8');
    expect(afterAll).toContain(DOMAIN_INNER);
    expect(afterAll).toContain('id=project-domain');
    expect(afterAll).not.toContain('id=core');
    expect(await listFiles(dir)).not.toContain(MANIFEST_PATH);
  });

  it('writes Windsurf workflows as Devin skills including /agentinit-customize', async () => {
    const dir = await temp.copyFixture('vitest-2');
    expect((await runCli(['init', '--yes', '--agents', 'windsurf', '--cwd', dir])).code).toBe(0);
    const files = await listFiles(dir);
    expect(files).toContain('.devin/skills/agentinit-customize/SKILL.md');
    expect(files).toContain('.devin/skills/new-feature/SKILL.md');
    expect(files.some((file) => file.startsWith('.windsurf/workflows/'))).toBe(false);
    await expectDoctorClean(dir);
  });

  it('writes Copilot workflows as skills including /agentinit-customize', async () => {
    const dir = await temp.copyFixture('vitest-2');
    expect((await runCli(['init', '--yes', '--agents', 'copilot', '--cwd', dir])).code).toBe(0);
    const files = await listFiles(dir);
    expect(files).toContain('.github/skills/agentinit-customize/SKILL.md');
    expect(files).toContain('.github/skills/new-feature/SKILL.md');
    expect(files.some((file) => file.startsWith('.github/prompts/'))).toBe(false);
    await expectDoctorClean(dir);
  });

  it('inlines Copilot core with the Project conventions section', async () => {
    const dir = await temp.copyFixture('vitest-2');
    expect((await runCli(['init', '--yes', '--copilot-inline', '--cwd', dir])).code).toBe(0);

    const agents = await readFile(path.join(dir, 'AGENTS.md'), 'utf8');
    expect(agents).toContain('## Project conventions');
    expect(agents).toContain('*.test.ts');

    const inline = await readFile(path.join(dir, '.github/copilot-instructions.md'), 'utf8');
    expect(inline).toContain('Copied from `AGENTS.md`');
    expect(inline).toContain('## Project conventions');
    expect(inline).toContain('*.test.ts');
    expect(inline).not.toContain('id=project-domain');
    await expectDoctorClean(dir);
  });

  it('warns only on an older-release manifest and fails under --strict', async () => {
    const dir = await temp.copyFixture('vitest-2');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    const customizePaths = [
      '.claude/skills/agentinit-customize/SKILL.md',
      '.github/skills/agentinit-customize/SKILL.md',
    ] as const;
    for (const file of customizePaths) {
      await unlink(path.join(dir, file));
    }

    const agentsPath = path.join(dir, 'AGENTS.md');
    const agents = await readFile(agentsPath, 'utf8');
    const core = findBlocks(agents, 'AGENTS.md').find((block) => block.id === 'core');
    expect(core).toBeDefined();
    if (core === undefined) return;
    expect(core.inner).toContain('## Project conventions');
    const withoutConventions = core.inner.replace(
      /\n## Project conventions\n\n[\s\S]*?(?=\n## )/u,
      '\n',
    );
    expect(withoutConventions).not.toContain('## Project conventions');
    const nextAgents = `${agents.slice(0, core.innerStart)}${withoutConventions}${agents.slice(core.innerEnd)}`;
    await writeFile(agentsPath, nextAgents);

    const manifest = await readRawManifest(dir);
    const prior = priorReleaseCliVersion();
    manifest.cliVersion = prior;
    const customizeSet = new Set<string>(customizePaths);
    manifest.files = Object.fromEntries(
      Object.entries(manifest.files).filter(([key]) => !customizeSet.has(key)),
    );
    const coreEntry = manifest.files['AGENTS.md#core'];
    expect(coreEntry).toBeDefined();
    if (coreEntry === undefined) return;
    coreEntry.sha256 = contentHash(withoutConventions);

    const [fragmentId, currentVersion] = Object.entries(manifest.fragments)[0] ?? [];
    expect(fragmentId).toBeDefined();
    expect(currentVersion).toBeDefined();
    if (fragmentId === undefined || currentVersion === undefined) return;
    const olderFragment = '0.0.1';
    manifest.fragments[fragmentId] = olderFragment;
    await writeRawManifest(dir, manifest);

    const result = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(result.code).toBe(0);
    const report = JSON.parse(result.stdout) as DoctorReport;
    expect(report.ok).toBe(true);
    expect(report.issues.length).toBeGreaterThan(0);
    expect(report.issues.every((issue) => issue.severity === 'warning')).toBe(true);

    for (const file of customizePaths) {
      expect(report.issues).toContainEqual(
        expect.objectContaining({
          kind: 'missing',
          severity: 'warning',
          path: file,
        }),
      );
    }
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        kind: 'rules-update',
        severity: 'warning',
        path: 'AGENTS.md#core',
      }),
    );
    expect(report.issues).toContainEqual({
      kind: 'fragment-update',
      severity: 'warning',
      message: `${fragmentId} ${olderFragment} → ${currentVersion}`,
      fix: 'npx @agentinit/cli update',
    });

    const strict = await runCli(['doctor', '--strict', '--json', '--cwd', dir]);
    expect(strict.code).toBe(2);
    const strictReport = JSON.parse(strict.stdout) as DoctorReport;
    expect(strictReport.ok).toBe(false);
  });
});

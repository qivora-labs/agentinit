import { readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { findBlocks } from '../../src/io/managed-block.js';
import { MANIFEST_PATH, readManifest } from '../../src/io/manifest.js';
import pkg from '../../package.json' with { type: 'json' };
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles } from './project.js';

const temp = createTempProject('agentinit-project-domain-');
const DOMAIN_INNER = '## Billing\nNever invent invoice totals.\n';
const DOMAIN_BLOCK = `<!-- agentinit:begin id=project-domain -->\n${DOMAIN_INNER}<!-- agentinit:end id=project-domain -->\n`;

afterEach(() => temp.cleanup());

async function initWithDomain(): Promise<{ dir: string; agentsBefore: string }> {
  const dir = await temp.copyFixture('next15-src');
  expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
  const agentsPath = path.join(dir, 'AGENTS.md');
  const agentsBefore = `${await readFile(agentsPath, 'utf8')}${DOMAIN_BLOCK}`;
  await writeFile(agentsPath, agentsBefore);
  return { dir, agentsBefore };
}

describe('project-domain user-owned block', () => {
  it('does not create a project-domain block on init', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const agents = await readFile(path.join(dir, 'AGENTS.md'), 'utf8');
    expect(agents).not.toContain('id=project-domain');
  });

  it('keeps a pre-existing domain block when adopting AGENTS.md', async () => {
    const dir = await temp.copyFixture('next15-src');
    const agentsPath = path.join(dir, 'AGENTS.md');
    await writeFile(agentsPath, `# Mine\n\nKeep this.\n\n${DOMAIN_BLOCK}`);

    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const next = await readFile(agentsPath, 'utf8');
    expect(next.startsWith('# Mine\n\nKeep this.\n')).toBe(true);
    expect(next).toContain('id=core');
    const domain = findBlocks(next, 'AGENTS.md').find((block) => block.id === 'project-domain');
    expect(domain?.inner).toBe(DOMAIN_INNER);

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest).not.toBeNull();
    if (manifest === null) return;
    expect(manifest.files['AGENTS.md#project-domain']).toBeUndefined();
  });

  it('leaves the domain block unchanged across init and update', async () => {
    const { dir, agentsBefore } = await initWithDomain();
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await readFile(path.join(dir, 'AGENTS.md'), 'utf8')).toBe(agentsBefore);

    expect((await runCli(['update', '--cwd', dir])).code).toBe(0);
    expect(await readFile(path.join(dir, 'AGENTS.md'), 'utf8')).toBe(agentsBefore);

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest).not.toBeNull();
    if (manifest === null) return;
    expect(manifest.files['AGENTS.md#project-domain']).toBeUndefined();
  });

  it('keeps the domain block on backup-and-replace of core', async () => {
    const { dir } = await initWithDomain();
    const agentsPath = path.join(dir, 'AGENTS.md');
    const current = await readFile(agentsPath, 'utf8');
    const core = findBlocks(current, 'AGENTS.md').find((block) => block.id === 'core');
    expect(core).toBeDefined();
    if (core === undefined) return;
    const edited = `${current.slice(0, core.innerStart)}edited core\n${current.slice(core.innerEnd)}`;
    await writeFile(agentsPath, edited);

    expect((await runCli(['init', '--yes', '--force', '--cwd', dir])).code).toBe(0);
    const next = await readFile(agentsPath, 'utf8');
    expect(next).toContain(DOMAIN_INNER);
    expect(next).not.toContain('edited core');
    const domain = findBlocks(next, 'AGENTS.md').find((block) => block.id === 'project-domain');
    expect(domain?.inner).toBe(DOMAIN_INNER);
  });

  it('keeps the domain block after remove --all', async () => {
    const { dir } = await initWithDomain();
    expect((await runCli(['remove', '--all', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await listFiles(dir)).toContain('AGENTS.md');
    expect(await listFiles(dir)).not.toContain(MANIFEST_PATH);
    const agents = await readFile(path.join(dir, 'AGENTS.md'), 'utf8');
    expect(agents).toContain(DOMAIN_INNER);
    expect(agents).toContain('id=project-domain');
    expect(agents).not.toContain('id=core');
  });

  it('does not report an edited domain block in doctor', async () => {
    const { dir } = await initWithDomain();
    const agentsPath = path.join(dir, 'AGENTS.md');
    const current = await readFile(agentsPath, 'utf8');
    await writeFile(agentsPath, current.replace(DOMAIN_INNER, '## Billing\nUpdated domain rules.\n'));

    const result = await runCli(['doctor', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout).toBe('No issues found.\n');

    const json = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(json.code).toBe(0);
    const payload = JSON.parse(json.stdout) as {
      ok: boolean;
      issues: readonly { kind: string; path?: string }[];
    };
    expect(payload.ok).toBe(true);
    expect(payload.issues.some((issue) => issue.path?.includes('project-domain'))).toBe(false);
    expect(payload.issues.some((issue) => issue.kind === 'edited')).toBe(false);
  });

  it('warns when the domain block pushes always-on tokens over budget', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const agentsPath = path.join(dir, 'AGENTS.md');
    const current = await readFile(agentsPath, 'utf8');
    const huge = `${'x'.repeat(8000)}\n`;
    await writeFile(
      agentsPath,
      `${current}<!-- agentinit:begin id=project-domain -->\n${huge}<!-- agentinit:end id=project-domain -->\n`,
    );

    const result = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(result.code).toBe(0);
    const payload = JSON.parse(result.stdout) as {
      ok: boolean;
      issues: readonly { kind: string; message: string }[];
    };
    expect(payload.ok).toBe(true);
    const warning = payload.issues.find((issue) => issue.kind === 'always-on-tokens');
    expect(warning).toBeDefined();
    expect(warning?.message).toContain('project-domain');
  });
});

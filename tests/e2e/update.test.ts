import { readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakePrompter } from '../../src/ui/prompter.js';
import { MANIFEST_PATH, readManifest } from '../../src/io/manifest.js';
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles, treeDigest } from './project.js';
import pkg from '../../package.json' with { type: 'json' };

const temp = createTempProject('agentinit-update-');

afterEach(() => temp.cleanup());

describe('update', () => {
  it('prints Already up to date and writes nothing on an up-to-date project', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const before = await treeDigest(dir);

    const result = await runCli(['update', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toContain('Already up to date');
    expect(await treeDigest(dir)).toBe(before);
  });

  it('lists a fragment version bump in TTY text and persists the new version', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest).not.toBeNull();
    if (manifest === null) return;
    const [id, current] = Object.entries(manifest.fragments)[0] ?? [];
    expect(id).toBeDefined();
    expect(current).toBeDefined();
    if (id === undefined || current === undefined) return;

    const older = '0.0.1';
    const raw = JSON.parse(await readFile(path.join(dir, MANIFEST_PATH), 'utf8')) as {
      fragments: Record<string, string>;
    };
    raw.fragments[id] = older;
    await writeFile(path.join(dir, MANIFEST_PATH), `${JSON.stringify(raw, null, 2)}\n`);

    const result = await runCli(['update', '--cwd', dir]);
    expect(result.code).toBe(0);
    const text = result.stdout + result.stderr;
    expect(text).toContain('Rule updates');
    expect(text).toContain(`${id} ${older} → ${current}`);
    expect(text).not.toContain('Already up to date');

    const next = await readManifest(dir, pkg.version);
    expect(next?.fragments[id]).toBe(current);
  });

  it('exits 1 without a manifest', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['update', '--cwd', dir]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Not initialized');
    expect(result.stderr).toContain('npx @agentinit/cli init');
  });

  it('skips an edited file without prompting on a TTY', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const rule = (await listFiles(dir)).find((file) => file.startsWith('.cursor/rules/'));
    expect(rule).toBeDefined();
    if (rule === undefined) return;

    const edited = '# hand edited\n';
    await writeFile(path.join(dir, rule), edited);

    // Empty script: any prompt would throw "No scripted answer left".
    const result = await runCli(['update', '--cwd', dir], {
      stdinTTY: true,
      stdoutTTY: true,
      prompter: createFakePrompter([]),
    });
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/skipped/iu);
    expect(await readFile(path.join(dir, rule), 'utf8')).toBe(edited);
  });

  it('supports --dry-run --json with fragmentChanges', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest).not.toBeNull();
    if (manifest === null) return;
    const [id, current] = Object.entries(manifest.fragments)[0] ?? [];
    expect(id).toBeDefined();
    expect(current).toBeDefined();
    if (id === undefined || current === undefined) return;

    const older = '0.0.1';
    const absolute = path.join(dir, MANIFEST_PATH);
    const raw = JSON.parse(await readFile(absolute, 'utf8')) as {
      fragments: Record<string, string>;
    };
    raw.fragments[id] = older;
    const stamped = `${JSON.stringify(raw, null, 2)}\n`;
    await writeFile(absolute, stamped);
    const before = await treeDigest(dir);

    const result = await runCli(['update', '--dry-run', '--json', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(await treeDigest(dir)).toBe(before);

    const payload = JSON.parse(result.stdout) as {
      dryRun: boolean;
      fragmentChanges: { id: string; from: string | null; to: string | null }[];
    };
    expect(payload.dryRun).toBe(true);
    expect(payload.fragmentChanges).toContainEqual({ id, from: older, to: current });
  });

  it('includes fragmentChanges: [] in --json when already up to date', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    const result = await runCli(['update', '--json', '--cwd', dir]);
    expect(result.code).toBe(0);
    const payload = JSON.parse(result.stdout) as {
      upToDate: boolean;
      fragmentChanges: unknown[];
    };
    expect(payload.upToDate).toBe(true);
    expect(payload.fragmentChanges).toEqual([]);
  });

  it('leaves the manifest unchanged when interrupted on a fragment-only write', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    const absolute = path.join(dir, MANIFEST_PATH);
    const raw = JSON.parse(await readFile(absolute, 'utf8')) as {
      fragments: Record<string, string>;
    };
    const [id] = Object.keys(raw.fragments);
    expect(id).toBeDefined();
    if (id === undefined) return;
    raw.fragments[id] = '0.0.1';
    await writeFile(absolute, `${JSON.stringify(raw, null, 2)}\n`);
    const before = await treeDigest(dir);

    const result = await runCli(['update', '--cwd', dir], { shouldStop: () => true });
    expect(result.code).toBe(130);
    expect(result.stderr).toContain('Interrupted.');
    expect(await treeDigest(dir)).toBe(before);
    expect((await listFiles(dir)).some((file) => file.endsWith('.tmp'))).toBe(false);
  });
});

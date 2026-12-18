import { readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readManifest } from '../../src/io/manifest.js';
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles, treeDigest } from './project.js';
import pkg from '../../package.json' with { type: 'json' };

const temp = createTempProject('agentinit-remove-ids-');
const SUFFIX = 'r80a';
const STAMP = `20261106T093700000Z-${SUFFIX}`;

afterEach(() => temp.cleanup());

async function addDevDependency(dir: string, name: string, version: string): Promise<void> {
  const file = path.join(dir, 'package.json');
  const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
  if (typeof parsed !== 'object' || parsed === null) throw new Error('package.json is not an object');
  const pkgJson = parsed as { devDependencies?: Record<string, string> };
  pkgJson.devDependencies = { ...pkgJson.devDependencies, [name]: version };
  await writeFile(file, `${JSON.stringify(pkgJson, null, 2)}\n`);
}

describe('remove <id...>', () => {
  it('removes a library, records the opt-out, and leaves doctor clean', async () => {
    const dir = await temp.copyFixture('next15-app');
    // Two agent targets so removal is proven beyond a single rule file.
    expect(
      (await runCli(['init', '--yes', '--agents', 'claude,windsurf', '--cwd', dir])).code,
    ).toBe(0);
    const filesBefore = await listFiles(dir);
    expect(filesBefore).toContain('.claude/rules/agentinit-zustand.md');
    expect(filesBefore).toContain('.windsurf/rules/agentinit-zustand.md');

    const result = await runCli(['remove', 'zustand', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toContain('Removed: Zustand');
    const filesAfter = await listFiles(dir);
    expect(filesAfter).not.toContain('.claude/rules/agentinit-zustand.md');
    expect(filesAfter).not.toContain('.windsurf/rules/agentinit-zustand.md');

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest?.selections.libraries).not.toContain('zustand');
    expect(manifest?.selections.excluded).toContain('zustand');

    const doctor = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(doctor.code).toBe(0);
    const report = JSON.parse(doctor.stdout) as { issues: { kind: string }[] };
    expect(report.issues.some((issue) => issue.kind === 'unselected')).toBe(false);
  });

  it('suggests a close id for an unknown fragment and writes nothing', async () => {
    const dir = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const before = await treeDigest(dir);

    const result = await runCli(['remove', 'zustnd', '--yes', '--cwd', dir]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Unknown fragment "zustnd". Did you mean "zustand"?');
    expect(await treeDigest(dir)).toBe(before);
  });

  it('reports a non-selected id without treating it as an error', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const before = await treeDigest(dir);

    const result = await runCli(['remove', 'zustand', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/not selected/iu);
    expect(await treeDigest(dir)).toBe(before);
  });

  it('records the opt-out for a library detected after init and writes none of its rules', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    await addDevDependency(dir, 'vitest', '3.1.1');
    const unselected = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(unselected.stdout).toContain('"unselected"');
    const filesBefore = await listFiles(dir);

    const result = await runCli(['remove', 'vitest', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toContain('Removed: Vitest');
    expect(result.stdout + result.stderr).not.toMatch(/not selected/iu);
    expect(await listFiles(dir)).toEqual(filesBefore);

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest?.selections.libraries).not.toContain('vitest');
    expect(manifest?.selections.excluded).toContain('vitest');

    const doctor = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(doctor.code).toBe(0);
    const again = await runCli(['init', '--yes', '--cwd', dir]);
    expect(again.code).toBe(0);
    expect(await listFiles(dir)).toEqual(filesBefore);
  });

  it('writes the rules again when add follows a remove that changed only the manifest', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    await addDevDependency(dir, 'vitest', '3.1.1');
    expect((await runCli(['remove', 'vitest', '--yes', '--cwd', dir])).code).toBe(0);

    const added = await runCli(['add', 'vitest', '--yes', '--cwd', dir]);
    expect(added.code).toBe(0);
    expect(await listFiles(dir)).toContain('.cursor/rules/agentinit-vitest.mdc');
    const manifest = await readManifest(dir, pkg.version);
    expect(manifest?.selections.libraries).toContain('vitest');
    expect(manifest?.selections.excluded).not.toContain('vitest');
  });

  it('leaves the manifest byte-identical on --dry-run of a manifest-only removal', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    await addDevDependency(dir, 'vitest', '3.1.1');
    const before = await treeDigest(dir);

    const result = await runCli(['remove', 'vitest', '--yes', '--dry-run', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(await treeDigest(dir)).toBe(before);
  });

  it('keeps a hand-edited rule with --yes and deletes it after backup with --force', async () => {
    const edited = '# hand edited\n';
    const kept = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', kept])).code).toBe(0);
    const rule = '.cursor/rules/agentinit-zustand.mdc';
    expect(await listFiles(kept)).toContain(rule);
    await writeFile(path.join(kept, rule), edited);

    const keep = await runCli(['remove', 'zustand', '--yes', '--cwd', kept]);
    expect(keep.code).toBe(0);
    expect(keep.stdout + keep.stderr).toMatch(/skipped|Kept/iu);
    expect(await readFile(path.join(kept, rule), 'utf8')).toBe(edited);
    const keepManifest = await readManifest(kept, pkg.version);
    expect(keepManifest?.selections.excluded).toContain('zustand');

    const forced = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', forced])).code).toBe(0);
    await writeFile(path.join(forced, rule), edited);
    const force = await runCli(['remove', 'zustand', '--yes', '--force', '--cwd', forced], {
      now: new Date('2026-11-06T09:37:00.000Z'),
      backupSuffix: SUFFIX,
    });
    expect(force.code).toBe(0);
    expect(await listFiles(forced)).not.toContain(rule);
    expect(await readFile(path.join(forced, '.agentinit/backups', STAMP, rule), 'utf8')).toBe(
      edited,
    );
  });

  it('exits 1 when removing a required id unless dependents are removed too', async () => {
    const dir = await temp.copyFixture('shadcn-components-json');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const manifest = await readManifest(dir, pkg.version);
    expect(manifest?.selections.libraries).toEqual(expect.arrayContaining(['shadcn', 'tailwind']));
    const before = await treeDigest(dir);

    const blocked = await runCli(['remove', 'tailwind', '--yes', '--cwd', dir]);
    expect(blocked.code).toBe(1);
    expect(blocked.stderr).toContain('Cannot remove "tailwind" — required by "shadcn"');
    expect(await treeDigest(dir)).toBe(before);

    const both = await runCli(['remove', 'tailwind', 'shadcn', '--yes', '--cwd', dir]);
    expect(both.code).toBe(0);
    const after = await readManifest(dir, pkg.version);
    expect(after?.selections.libraries).not.toContain('tailwind');
    expect(after?.selections.libraries).not.toContain('shadcn');
    expect(after?.selections.excluded).toEqual(expect.arrayContaining(['shadcn', 'tailwind']));
  });

  it('supports --dry-run --json without writing', async () => {
    const dir = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const before = await treeDigest(dir);

    const result = await runCli([
      'remove',
      'zustand',
      '--yes',
      '--dry-run',
      '--json',
      '--cwd',
      dir,
    ]);
    expect(result.code).toBe(0);
    expect(await treeDigest(dir)).toBe(before);

    const payload = JSON.parse(result.stdout) as {
      dryRun: boolean;
      upToDate: boolean;
      notices: string[];
      files: { path: string; action: string }[];
    };
    expect(payload.dryRun).toBe(true);
    expect(payload.upToDate).toBe(false);
    expect(payload.notices.some((notice) => notice.includes('Removed:'))).toBe(true);
    expect(payload.files.some((file) => file.path.includes('zustand'))).toBe(true);
  });

  it('restores files when add runs after remove', async () => {
    const dir = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    expect((await runCli(['remove', 'zustand', '--yes', '--cwd', dir])).code).toBe(0);
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-zustand.mdc');

    const added = await runCli(['add', 'zustand', '--yes', '--cwd', dir]);
    expect(added.code).toBe(0);
    expect(await listFiles(dir)).toContain('.cursor/rules/agentinit-zustand.mdc');
    const manifest = await readManifest(dir, pkg.version);
    expect(manifest?.selections.libraries).toContain('zustand');
    expect(manifest?.selections.excluded).not.toContain('zustand');
  });

  it('rejects --all combined with ids and requires ids or --all', async () => {
    const dir = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);

    const mixed = await runCli(['remove', 'zustand', '--all', '--yes', '--cwd', dir]);
    expect(mixed.code).toBe(1);
    expect(mixed.stderr).toContain('Pass fragment ids or `--all`, not both.');

    const empty = await runCli(['remove', '--yes', '--cwd', dir]);
    expect(empty.code).toBe(1);
    expect(empty.stderr).toContain('Specify at least one fragment id, or pass `--all`.');
  });

  it('exits 1 without a manifest', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['remove', 'zustand', '--yes', '--cwd', dir]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Not initialized');
    expect(result.stderr).toContain('npx @agentinit/cli init');
  });
});

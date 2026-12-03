import { readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MANIFEST_PATH, readManifest } from '../../src/io/manifest.js';
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles, treeDigest } from './project.js';
import pkg from '../../package.json' with { type: 'json' };

const temp = createTempProject('agentinit-add-');

afterEach(() => temp.cleanup());

async function readPackage(dir: string): Promise<{
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}> {
  return JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
}

async function writePackage(dir: string, manifest: unknown): Promise<void> {
  await writeFile(path.join(dir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

async function initWithExcludedZustand(dir: string): Promise<void> {
  expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
  const pkgJson = await readPackage(dir);
  pkgJson.dependencies = { ...pkgJson.dependencies, zustand: '5.0.0' };
  await writePackage(dir, pkgJson);

  const absolute = path.join(dir, MANIFEST_PATH);
  const saved = JSON.parse(await readFile(absolute, 'utf8')) as {
    selections: { libraries: string[]; excluded: string[] };
  };
  saved.selections.excluded = ['zustand'];
  saved.selections.libraries = saved.selections.libraries.filter((id) => id !== 'zustand');
  await writeFile(absolute, `${JSON.stringify(saved, null, 2)}\n`);
}

describe('add', () => {
  it('adds a detected-but-excluded library and writes its rule files', async () => {
    const dir = await temp.copyFixture('next15-src');
    await initWithExcludedZustand(dir);
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-zustand.mdc');

    const result = await runCli(['add', 'zustand', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toContain('Added: Zustand');
    expect(await listFiles(dir)).toContain('.cursor/rules/agentinit-zustand.mdc');

    const manifest = await readManifest(dir, pkg.version);
    expect(manifest?.selections.libraries).toContain('zustand');
    expect(manifest?.selections.excluded).not.toContain('zustand');
  });

  it('suggests a close id for an unknown fragment and writes nothing', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const before = await treeDigest(dir);

    const result = await runCli(['add', 'zustnd', '--yes', '--cwd', dir]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Unknown fragment "zustnd". Did you mean "zustand"?');
    expect(await treeDigest(dir)).toBe(before);
  });

  it('rejects an out-of-range add without --force and leaves the project unchanged', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const pkgJson = await readPackage(dir);
    pkgJson.dependencies = { ...pkgJson.dependencies, zustand: '3.0.0' };
    await writePackage(dir, pkgJson);
    const before = await treeDigest(dir);

    const result = await runCli(['add', 'zustand', '--yes', '--cwd', dir]);
    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/zustand@3\.0\.0 is outside the supported range/u);
    expect(await treeDigest(dir)).toBe(before);
  });

  it('adds an out-of-range fragment with --force and doctor reports unsupported-version', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const pkgJson = await readPackage(dir);
    pkgJson.dependencies = { ...pkgJson.dependencies, zustand: '3.0.0' };
    await writePackage(dir, pkgJson);

    const result = await runCli(['add', 'zustand', '--yes', '--force', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/outside the supported range/u);
    expect(await listFiles(dir)).toContain('.cursor/rules/agentinit-zustand.mdc');

    const doctor = await runCli(['doctor', '--json', '--cwd', dir]);
    expect(doctor.code).toBe(2);
    const report = JSON.parse(doctor.stdout) as {
      issues: { kind: string; message: string }[];
    };
    expect(report.issues.some((issue) => issue.kind === 'unsupported-version')).toBe(true);
    expect(
      report.issues.some(
        (issue) =>
          issue.kind === 'unsupported-version' &&
          issue.message.includes('zustand') &&
          issue.message.includes('3.0.0'),
      ),
    ).toBe(true);
  });

  it('reports an already-selected id without treating it as an error', async () => {
    const dir = await temp.copyFixture('next15-app');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const before = await treeDigest(dir);

    const result = await runCli(['add', 'zustand', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/already selected/iu);
    expect(await treeDigest(dir)).toBe(before);
  });

  it('supports --dry-run --json without writing', async () => {
    const dir = await temp.copyFixture('next15-src');
    await initWithExcludedZustand(dir);
    const before = await treeDigest(dir);

    const result = await runCli(['add', 'zustand', '--yes', '--dry-run', '--json', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(await treeDigest(dir)).toBe(before);

    const payload = JSON.parse(result.stdout) as {
      dryRun: boolean;
      upToDate: boolean;
      notices: string[];
      files: { path: string }[];
    };
    expect(payload.dryRun).toBe(true);
    expect(payload.upToDate).toBe(false);
    expect(payload.notices.some((notice) => notice.includes('Added:'))).toBe(true);
    expect(payload.files.some((file) => file.path.includes('zustand'))).toBe(true);
  });

  it('exits 1 when the package is not installed unless --force', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const before = await treeDigest(dir);

    const blocked = await runCli(['add', 'zustand', '--yes', '--cwd', dir]);
    expect(blocked.code).toBe(1);
    expect(blocked.stderr).toContain('zustand is not installed');
    expect(await treeDigest(dir)).toBe(before);

    const forced = await runCli(['add', 'zustand', '--yes', '--force', '--cwd', dir]);
    expect(forced.code).toBe(0);
    expect(forced.stdout + forced.stderr).toContain('zustand is not installed');
    expect(await listFiles(dir)).toContain('.cursor/rules/agentinit-zustand.mdc');
  });

  it('exits 1 without a manifest', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['add', 'zustand', '--yes', '--cwd', dir]);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain('Not initialized');
    expect(result.stderr).toContain('npx @agentinit/cli init');
  });
});

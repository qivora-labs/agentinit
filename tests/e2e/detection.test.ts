import { mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { NO_FRAMEWORK_NOTICE } from '../../src/ui/format.js';
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles } from './project.js';

const temp = createTempProject('agentinit-detect-');

afterEach(() => temp.cleanup());

describe('detection', () => {
  it('A JavaScript-only project exits 0 with --yes, selects javascript, and writes files', async () => {
    const yesDir = await temp.copyFixture('js-only');
    const yes = await runCli(['init', '--yes', '--cwd', yesDir]);
    expect(yes.code).toBe(0);
    expect(yes.stderr).not.toContain("JavaScript projects aren't supported yet");
    expect(await listFiles(yesDir)).toContain('AGENTS.md');
    const agents = await readFile(path.join(yesDir, 'AGENTS.md'), 'utf8');
    expect(agents).toContain("ALWAYS** treat this project's module system as CommonJS");
    const manifest = JSON.parse(await readFile(path.join(yesDir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { language: string };
    };
    expect(manifest.selections.language).toBe('javascript');
  });

  it.each([
    ['next15-src-js', 'javascript', 'nextjs-app-router', 'ES modules'],
    ['vite-react-js', 'javascript', 'react-vite', 'ES modules'],
    ['express-cjs', 'javascript', 'express', 'CommonJS'],
    ['mixed-allowjs', 'typescript-strict', 'nextjs-app-router', undefined],
  ] as const)(
    'JavaScript fixture %s: init --yes and doctor exit 0',
    async (fixture, language, framework, moduleSystem) => {
      const dir = await temp.copyFixture(fixture);
      const init = await runCli(['init', '--yes', '--cwd', dir]);
      expect(init.code, fixture).toBe(0);
      expect(init.stderr, fixture).not.toContain('This is a bug');
      expect(await listFiles(dir)).toContain('AGENTS.md');

      const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
        selections: { language: string; frameworks: string[] };
      };
      expect(manifest.selections.language).toBe(language);
      expect(manifest.selections.frameworks).toContain(framework);

      const agents = await readFile(path.join(dir, 'AGENTS.md'), 'utf8');
      if (moduleSystem !== undefined) {
        expect(agents).toContain(`ALWAYS** treat this project's module system as ${moduleSystem}`);
      } else {
        expect(agents).not.toContain("ALWAYS** treat this project's module system as");
      }

      const doctor = await runCli(['doctor', '--cwd', dir]);
      expect(doctor.code, fixture).toBe(0);
      expect(doctor.stdout).toContain('No issues found.');
    },
  );

  it('A monorepo root exits 1 with instructions; running inside a workspace package works', async () => {
    const root = await temp.copyFixture('pnpm-monorepo');
    const before = await listFiles(root);
    const rejected = await runCli(['init', '--yes', '--cwd', root]);
    expect(rejected.code).toBe(1);
    expect(rejected.stderr).toContain('This directory is a monorepo root (pnpm). Run inside a single package.');
    expect(await listFiles(root)).toEqual(before);

    const interactive = await runCli(['init', '--cwd', root], { stdinTTY: true, stdoutTTY: true });
    expect(interactive.code).toBe(1);
    expect(interactive.stderr).toContain('Run inside a single package.');
    expect(await listFiles(root)).toEqual(before);

    const pkg = path.join(root, 'packages/web');
    const result = await runCli(['init', '--yes', '--cwd', pkg]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('This is a bug');
    expect(await listFiles(pkg)).toContain('AGENTS.md');
  });

  it('Versions are resolved from node_modules first; a workspace:* or catalog: specifier never crashes detection', async () => {
    const root = await temp.copyFixture('pnpm-monorepo');
    const pkg = path.join(root, 'packages/api');
    const result = await runCli(['init', '--yes', '--cwd', pkg]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('This is a bug');
    expect(result.stderr).not.toContain('next version is unknown');
    const manifest = JSON.parse(await readFile(path.join(pkg, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[] };
    };
    expect(manifest.selections.frameworks).toContain('nextjs-app-router');
  });

  it('Inside a workspace package, init selects the installed Next version and doctor stays clean', async () => {
    const root = await temp.copyFixture('pnpm-monorepo');
    await mkdir(path.join(root, '.git'));
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({
        name: 'pnpm-monorepo',
        private: true,
        packageManager: 'pnpm@10.14.0',
      }),
    );
    await writeFile(
      path.join(root, 'pnpm-lock.yaml'),
      [
        "lockfileVersion: '9.0'",
        'importers:',
        '  packages/web:',
        '    dependencies:',
        '      next:',
        '        specifier: ^16.0.0',
        '        version: 16.4.0(react@19.0.0)',
        '    devDependencies:',
        '      typescript:',
        '        specifier: 5.9.0',
        '        version: 5.9.0',
        '',
      ].join('\n'),
    );
    const pkg = path.join(root, 'packages/web');
    await writeFile(
      path.join(pkg, 'package.json'),
      JSON.stringify({
        name: 'web',
        scripts: { test: 'vitest run' },
        dependencies: { next: '^16.0.0' },
        devDependencies: { typescript: '5.9.0' },
      }),
    );
    await mkdir(path.join(pkg, 'src', 'app'), { recursive: true });
    await writeFile(path.join(pkg, 'src', 'app', 'page.ts'), 'export default function Page() {}\n');
    const store = path.join(root, 'node_modules', '.pnpm', 'next@16.4.0', 'node_modules', 'next');
    await mkdir(store, { recursive: true });
    await writeFile(path.join(store, 'package.json'), JSON.stringify({ name: 'next', version: '16.4.0' }));
    await mkdir(path.join(pkg, 'node_modules'), { recursive: true });
    await symlink(store, path.join(pkg, 'node_modules', 'next'), 'dir');

    const init = await runCli(['init', '--yes', '--cwd', pkg]);
    expect(init.code).toBe(0);
    const manifest = JSON.parse(await readFile(path.join(pkg, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[] };
    };
    expect(manifest.selections.frameworks).toContain('nextjs-app-router');
    expect(manifest.selections.frameworks).not.toContain('nextjs-app-router-15');

    const agents = await readFile(path.join(pkg, 'AGENTS.md'), 'utf8');
    expect(agents).toContain('pnpm test');
    expect(agents).not.toContain('npm run test');

    // Default agents include Claude, so Cursor defers to `.claude/skills/` (PRD §5.2).
    const workflow = await readFile(path.join(pkg, '.claude/skills/new-feature/SKILL.md'), 'utf8');
    expect(workflow).toContain('pnpm test');
    expect(workflow).not.toContain('npm run test');

    const doctor = await runCli(['doctor', '--cwd', pkg]);
    expect(doctor.code).toBe(0);
    expect(doctor.stdout).toContain('No issues found.');
  });

  it('A Yarn project selects the same Next fragment with and without node_modules; doctor stays clean', async () => {
    const withModules = await temp.copyFixture('yarn-next16-classic');
    await mkdir(path.join(withModules, 'node_modules', 'next'), { recursive: true });
    await writeFile(
      path.join(withModules, 'node_modules', 'next', 'package.json'),
      JSON.stringify({ name: 'next', version: '16.4.0' }),
    );
    const withoutModules = await temp.copyFixture('yarn-next16-classic');

    const installed = await runCli(['init', '--yes', '--cwd', withModules]);
    expect(installed.code).toBe(0);
    const installedManifest = JSON.parse(
      await readFile(path.join(withModules, '.agentinit/manifest.json'), 'utf8'),
    ) as { selections: { frameworks: string[] } };
    expect(installedManifest.selections.frameworks).toContain('nextjs-app-router');
    expect(installedManifest.selections.frameworks).not.toContain('nextjs-app-router-15');

    const locked = await runCli(['init', '--yes', '--cwd', withoutModules]);
    expect(locked.code).toBe(0);
    const lockedManifest = JSON.parse(
      await readFile(path.join(withoutModules, '.agentinit/manifest.json'), 'utf8'),
    ) as { selections: { frameworks: string[] } };
    expect(lockedManifest.selections.frameworks).toEqual(installedManifest.selections.frameworks);

    const doctor = await runCli(['doctor', '--cwd', withoutModules]);
    expect(doctor.code).toBe(0);
    expect(doctor.stdout).toContain('No issues found.');
  });

  it('A tsconfig.json with comments, trailing commas, and extends is parsed correctly', async () => {
    const dir = await temp.copyFixture('jsonc-tsconfig-extends');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('Invalid tsconfig.json');
    const agents = await readFile(path.join(dir, 'AGENTS.md'), 'utf8');
    expect(agents).toContain('## TypeScript Strict');
  });

  it('A project with both app/ and pages/ gets both Next.js fragments', async () => {
    const dir = await temp.copyFixture('next-app-and-pages');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[] };
    };
    expect(manifest.selections.frameworks).toEqual(['nextjs-app-router', 'nextjs-pages-router']);
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-nextjs-app-router.mdc');
    expect(files).toContain('.cursor/rules/agentinit-nextjs-pages-router.mdc');
  });

  it('A TypeScript project with no supported framework (e.g., a CLI) gets base rules and a notice, and exits 0 with --yes', async () => {
    const dir = await temp.copyFixture('node-cli-ts');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).toContain(NO_FRAMEWORK_NOTICE);
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[]; language: string };
    };
    expect(manifest.selections.frameworks).toEqual([]);
    expect(manifest.selections.language).toBe('typescript-strict');
    expect(await listFiles(dir)).toContain('AGENTS.md');
  });

  it('An unsupported version (e.g., Tailwind v3) is skipped with a notice', async () => {
    const dir = await temp.copyFixture('tailwind-v3');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).toContain('tailwindcss@3.4.17 detected — no matching rules yet.');
    const files = await listFiles(dir);
    expect(files.some((file) => file.includes('tailwind'))).toBe(false);
  });

  it('Next.js 15 App Router gets framework and Tailwind rules; manifest selections match fragments', async () => {
    const dir = await temp.copyFixture('next15-app');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('targets a different framework');
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-nextjs-app-router-15.mdc');
    expect(files).toContain('.cursor/rules/agentinit-tailwind.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[]; libraries: string[] };
      fragments: Record<string, string>;
    };
    expect(manifest.selections.frameworks).toEqual(['nextjs-app-router-15']);
    expect(manifest.selections.libraries).toEqual(['tailwind', 'vitest', 'zustand']);
    expect(Object.keys(manifest.fragments)).toEqual(
      expect.arrayContaining(['nextjs-app-router-15', 'tailwind', 'vitest', 'zustand']),
    );
    expect(manifest.selections.libraries.every((id) => id in manifest.fragments)).toBe(true);
    expect(manifest.selections.frameworks.every((id) => id in manifest.fragments)).toBe(true);

    const again = await runCli(['init', '--yes', '--cwd', dir]);
    expect(again.code).toBe(0);
    expect(again.stdout).toContain('Already up to date.');
  });

  it('Express 4 gets Express 4 rules', async () => {
    const dir = await temp.copyFixture('express4-ts');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-express-4.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[] };
    };
    expect(manifest.selections.frameworks).toEqual(['express-4']);
  });

  it('React 18 + Vite 5 gets react-vite-18 rules', async () => {
    const dir = await temp.copyFixture('vite-react18');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-react-vite-18.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[] };
    };
    expect(manifest.selections.frameworks).toEqual(['react-vite-18']);
  });

  it('Zustand 4 gets zustand rules', async () => {
    const dir = await temp.copyFixture('zustand-4');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('zustand@');
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-zustand.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[]; libraries: string[] };
    };
    expect(manifest.selections.frameworks).toEqual(['react-vite']);
    expect(manifest.selections.libraries).toContain('zustand');
  });

  it('Vitest 2 gets vitest rules', async () => {
    const dir = await temp.copyFixture('vitest-2');
    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('vitest@');
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-vitest.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { libraries: string[] };
    };
    expect(manifest.selections.libraries).toContain('vitest');
  });

  it('Vitest 3 still gets vitest rules', async () => {
    const dir = await temp.copyFixture('vitest-2');
    const pkgPath = path.join(dir, 'package.json');
    const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as {
      devDependencies: Record<string, string>;
    };
    pkg.devDependencies.vitest = '3.0.5';
    await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    const lockPath = path.join(dir, 'package-lock.json');
    const lock = JSON.parse(await readFile(lockPath, 'utf8')) as {
      packages: Record<string, { version: string }>;
    };
    const vitestPkg = lock.packages['node_modules/vitest'];
    if (vitestPkg !== undefined) vitestPkg.version = '3.0.5';
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('vitest@');
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-vitest.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { libraries: string[] };
    };
    expect(manifest.selections.libraries).toContain('vitest');
  });

  it.each(['30.5.2', '29.7.0'])('Jest %s gets jest rules on its test files', async (version) => {
    const dir = await temp.copyFixture('jest-ts');
    await setInstalledVersions(dir, { jest: version });

    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('jest@');
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-jest.mdc');
    expect(files).not.toContain('.cursor/rules/agentinit-vitest.mdc');
    const rule = await readFile(path.join(dir, '.cursor/rules/agentinit-jest.mdc'), 'utf8');
    expect(rule).toContain('**/__tests__/**/*.ts');
    expect(rule).toContain('`pnpm test`');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[]; libraries: string[] };
    };
    expect(manifest.selections.frameworks).toEqual([]);
    expect(manifest.selections.libraries).toEqual(['jest']);
  });

  it('Jest 28 is outside the jest range and gets a notice', async () => {
    const dir = await temp.copyFixture('jest-ts');
    await setInstalledVersions(dir, { jest: '28.1.3' });

    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).toContain('jest@28.1.3');
    expect(await listFiles(dir)).not.toContain('.cursor/rules/agentinit-jest.mdc');
  });

  it('a project with both Jest and Vitest gets both rule sets', async () => {
    const dir = await temp.copyFixture('jest-ts');
    await setInstalledVersions(dir, { vitest: '3.2.4' });

    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-jest.mdc');
    expect(files).toContain('.cursor/rules/agentinit-vitest.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { libraries: string[] };
    };
    expect(manifest.selections.libraries).toEqual(['jest', 'vitest']);
  });

  it('React 19 + Vite 5 gets react-vite rules', async () => {
    const dir = await temp.copyFixture('vite-react');
    const pkgPath = path.join(dir, 'package.json');
    const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    pkg.devDependencies.vite = '5.4.11';
    await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    const lockPath = path.join(dir, 'package-lock.json');
    const lock = JSON.parse(await readFile(lockPath, 'utf8')) as {
      packages: Record<string, { version: string }>;
    };
    const vitePkg = lock.packages['node_modules/vite'];
    if (vitePkg !== undefined) vitePkg.version = '5.4.11';
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr).not.toContain('detected — no matching rules yet.');
    const files = await listFiles(dir);
    expect(files).toContain('.cursor/rules/agentinit-react-vite.mdc');
    expect(files).not.toContain('.cursor/rules/agentinit-react-vite-18.mdc');
    const manifest = JSON.parse(await readFile(path.join(dir, '.agentinit/manifest.json'), 'utf8')) as {
      selections: { frameworks: string[] };
    };
    expect(manifest.selections.frameworks).toEqual(['react-vite']);
  });

  it('An unsupported Next.js version gets one clear notice and no different-framework library skip', async () => {
    const dir = await temp.copyFixture('next15-app');
    const pkgPath = path.join(dir, 'package.json');
    const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    pkg.dependencies.next = '12.3.4';
    await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    const lockPath = path.join(dir, 'package-lock.json');
    const lock = JSON.parse(await readFile(lockPath, 'utf8')) as {
      packages: Record<string, { version: string }>;
    };
    const nextPkg = lock.packages['node_modules/next'];
    if (nextPkg !== undefined) nextPkg.version = '12.3.4';
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

    const result = await runCli(['init', '--yes', '--cwd', dir]);
    expect(result.code).toBe(0);
    expect(result.stderr.match(/next@12\.3\.4 detected — no matching rules yet\./g)).toEqual([
      'next@12.3.4 detected — no matching rules yet.',
    ]);
    expect(result.stderr).toContain(
      'Tailwind CSS needs a supported framework (Next.js, React + Vite); none was selected.',
    );
    expect(result.stderr).not.toContain('targets a different framework');
    const files = await listFiles(dir);
    expect(files.some((file) => file.includes('nextjs'))).toBe(false);
    expect(files.some((file) => file.includes('tailwind'))).toBe(false);
  });
});

/** Pins each package in both `devDependencies` and `package-lock.json`, adding it when missing. */
async function setInstalledVersions(dir: string, versions: Record<string, string>): Promise<void> {
  const pkgPath = path.join(dir, 'package.json');
  const pkg = JSON.parse(await readFile(pkgPath, 'utf8')) as {
    devDependencies: Record<string, string>;
  };
  const lockPath = path.join(dir, 'package-lock.json');
  const lock = JSON.parse(await readFile(lockPath, 'utf8')) as {
    packages: Record<string, { version: string }>;
  };
  for (const [name, version] of Object.entries(versions)) {
    pkg.devDependencies[name] = version;
    lock.packages[`node_modules/${name}`] = { version };
  }
  await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
}

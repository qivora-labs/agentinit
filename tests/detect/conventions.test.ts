import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_CONVENTION_LIMITS,
  detectConventions,
  listSourceFiles,
} from '../../src/detect/conventions.js';
import { readPackageJson, type PackageJson } from '../../src/detect/packages.js';

const fixturesRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../fixtures/detect-conventions',
);

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(directories.splice(0).map(async (dir) => rm(dir, { recursive: true, force: true })));
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'agentinit-conventions-'));
  directories.push(dir);
  return dir;
}

async function copyFixture(name: string): Promise<string> {
  const dir = await tempDir();
  await cp(path.join(fixturesRoot, name), dir, { recursive: true });
  return dir;
}

function pkg(root: string): PackageJson {
  const json = readPackageJson(root);
  if (json === null) throw new Error(`missing package.json in ${root}`);
  return json;
}

describe('detectConventions', () => {
  it('reports path aliases and alias-dominant import style', async () => {
    const root = await copyFixture('aliases-dominant');
    expect(detectConventions(root, pkg(root))).toEqual({
      pathAliases: ['@/*', '@lib/*'],
      importStyle: 'alias',
    });
  });

  it('reports relative-dominant import style without path aliases', async () => {
    const root = await copyFixture('relative-dominant');
    expect(detectConventions(root, pkg(root))).toEqual({
      importStyle: 'relative',
    });
  });

  it('omits import style when neither alias nor relative reaches 70%', async () => {
    const root = await copyFixture('relative-mixed');
    const conventions = detectConventions(root, pkg(root));
    expect(conventions.pathAliases).toEqual(['@/*']);
    expect(conventions.importStyle).toBeUndefined();
  });

  it('reports colocated tests', async () => {
    const root = await copyFixture('colocated-tests');
    expect(detectConventions(root, pkg(root))).toEqual({
      testLocation: 'colocated',
    });
  });

  it('reports a separate tests/ folder', async () => {
    const root = await copyFixture('separate-tests');
    expect(detectConventions(root, pkg(root))).toEqual({
      testLocation: 'separate',
      importStyle: 'relative',
    });
  });

  it('omits test location when colocated and separate counts tie', async () => {
    const root = await tempDir();
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'mixed-tests', devDependencies: { typescript: '5.9.0' } }),
    );
    await mkdir(path.join(root, 'src'), { recursive: true });
    await mkdir(path.join(root, 'tests'), { recursive: true });
    await writeFile(path.join(root, 'src', 'sum.ts'), 'export const sum = 1;\n');
    await writeFile(path.join(root, 'src', 'sum.test.ts'), "import { sum } from './sum';\n");
    await writeFile(path.join(root, 'tests', 'other.test.ts'), "import { sum } from '../src/sum';\n");

    expect(detectConventions(root, pkg(root)).testLocation).toBeUndefined();
  });

  it('still finds tests/ when a large src/ would fill the source-file cap', async () => {
    const root = await tempDir();
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'capped-tests', devDependencies: { typescript: '5.9.0' } }),
    );
    await mkdir(path.join(root, 'src'), { recursive: true });
    await mkdir(path.join(root, 'tests'), { recursive: true });
    // Cap of 10 would fill with src/* before tests/ if test location reused the
    // source walk (src sorts before tests). One colocated file must not win.
    for (let index = 0; index < 12; index += 1) {
      const name = `f${String(index).padStart(2, '0')}.ts`;
      await writeFile(path.join(root, 'src', name), `export const n = ${String(index)};\n`);
    }
    await writeFile(path.join(root, 'src', 'sum.test.ts'), "import { n } from './f00';\n");
    for (let index = 0; index < 5; index += 1) {
      await writeFile(
        path.join(root, 'tests', `t${String(index)}.test.ts`),
        "import { n } from '../src/f00';\n",
      );
    }

    expect(
      detectConventions(root, pkg(root), {
        maxFiles: 10,
        maxBytesPerFile: DEFAULT_CONVENTION_LIMITS.maxBytesPerFile,
      }).testLocation,
    ).toBe('separate');
  });

  it('counts imports and re-exports whose binding list spans several lines', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'src', 'feature'), { recursive: true });
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'multiline-imports', devDependencies: { typescript: '5.9.0' } }),
    );
    await writeFile(
      path.join(root, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, paths: { '@/*': ['./src/*'] } } }),
    );
    // Prettier output: one alias import on a line, three wrapped relative ones.
    await writeFile(
      path.join(root, 'src', 'feature', 'index.ts'),
      [
        "import { one } from '@/lib/one';",
        'import {',
        '  alpha,',
        '  beta,',
        "} from '../lib/alpha';",
        'import type {',
        '  Gamma,',
        '  Delta,',
        "} from '../lib/types';",
        'export {',
        '  epsilon,',
        '  zeta,',
        "} from '../lib/epsilon';",
        '',
      ].join('\n'),
    );

    expect(detectConventions(root, pkg(root)).importStyle).toBe('relative');
  });

  it('does not treat a bare * path mapping as matching every import', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'src', 'lib'), { recursive: true });
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'star-paths', devDependencies: { typescript: '5.9.0' } }),
    );
    await writeFile(
      path.join(root, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, paths: { '*': ['./*'] } } }),
    );
    await writeFile(path.join(root, 'src', 'lib', 'n.ts'), 'export const n = 1;\n');
    await writeFile(
      path.join(root, 'src', 'index.ts'),
      "import { n } from './lib/n';\nexport { n };\n",
    );

    const conventions = detectConventions(root, pkg(root));
    expect(conventions.pathAliases).toEqual(['*']);
    expect(conventions.importStyle).toBe('relative');
  });

  it('reports ESLint and Prettier with config paths', async () => {
    const root = await copyFixture('eslint-prettier');
    expect(detectConventions(root, pkg(root))).toEqual({
      lintFormatTools: [
        { id: 'eslint', configPath: 'eslint.config.js' },
        { id: 'prettier', configPath: '.prettierrc' },
      ],
    });
  });

  it('reports Biome with its config path', async () => {
    const root = await copyFixture('biome-only');
    expect(detectConventions(root, pkg(root))).toEqual({
      lintFormatTools: [{ id: 'biome', configPath: 'biome.json' }],
    });
  });

  it('reports oxlint with its config path', async () => {
    const root = await tempDir();
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'oxlint-only', devDependencies: { oxlint: '0.15.0' } }),
    );
    await writeFile(path.join(root, '.oxlintrc.json'), '{}\n');
    await mkdir(path.join(root, 'src'), { recursive: true });
    await writeFile(path.join(root, 'src', 'index.ts'), 'export const ok = true;\n');

    expect(detectConventions(root, pkg(root)).lintFormatTools).toEqual([
      { id: 'oxlint', configPath: '.oxlintrc.json' },
    ]);
  });

  it('reports oxlint from the dependency when no config file exists', async () => {
    const root = await tempDir();
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'oxlint-dep', devDependencies: { oxlint: '0.15.0' } }),
    );
    await mkdir(path.join(root, 'src'), { recursive: true });
    await writeFile(path.join(root, 'src', 'index.ts'), 'export const ok = true;\n');

    expect(detectConventions(root, pkg(root)).lintFormatTools).toEqual([
      { id: 'oxlint', configPath: 'package.json' },
    ]);
  });

  it('reports a tool from package.json keys when no config file exists', async () => {
    const root = await tempDir();
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({
        name: 'pkg-keys',
        eslintConfig: { extends: [] },
        prettier: { singleQuote: true },
        devDependencies: { typescript: '5.9.0' },
      }),
    );
    await mkdir(path.join(root, 'src'), { recursive: true });
    await writeFile(path.join(root, 'src', 'index.ts'), 'export const ok = true;\n');

    expect(detectConventions(root, pkg(root)).lintFormatTools).toEqual([
      { id: 'eslint', configPath: 'package.json' },
      { id: 'prettier', configPath: 'package.json' },
    ]);
  });

  it('skips node_modules, build output, and dot-folders when listing sources', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'src'), { recursive: true });
    await mkdir(path.join(root, 'node_modules', 'pkg'), { recursive: true });
    await mkdir(path.join(root, 'dist'), { recursive: true });
    await mkdir(path.join(root, '.hidden'), { recursive: true });
    await writeFile(path.join(root, 'src', 'index.ts'), 'export {};\n');
    await writeFile(path.join(root, 'node_modules', 'pkg', 'index.js'), 'module.exports = {};\n');
    await writeFile(path.join(root, 'dist', 'index.js'), 'export {};\n');
    await writeFile(path.join(root, '.hidden', 'secret.ts'), 'export {};\n');

    expect(listSourceFiles(root)).toEqual(['src/index.ts']);
  });

  it('enforces the maxFiles scan limit', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'src'), { recursive: true });
    for (let index = 0; index < 30; index += 1) {
      const name = `f${String(index).padStart(2, '0')}.ts`;
      await writeFile(path.join(root, 'src', name), `export const n = ${String(index)};\n`);
    }
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'many-files', devDependencies: { typescript: '5.9.0' } }),
    );

    expect(listSourceFiles(root, 10)).toHaveLength(10);
    expect(listSourceFiles(root, 10)).toEqual([
      'src/f00.ts',
      'src/f01.ts',
      'src/f02.ts',
      'src/f03.ts',
      'src/f04.ts',
      'src/f05.ts',
      'src/f06.ts',
      'src/f07.ts',
      'src/f08.ts',
      'src/f09.ts',
    ]);

    const conventions = detectConventions(root, pkg(root), {
      maxFiles: 10,
      maxBytesPerFile: DEFAULT_CONVENTION_LIMITS.maxBytesPerFile,
    });
    expect(conventions).toEqual({});
  });

  it('reads at most maxBytesPerFile from each source', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'src', 'lib'), { recursive: true });
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'capped', devDependencies: { typescript: '5.9.0' } }),
    );
    await writeFile(
      path.join(root, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, paths: { '@/*': ['./src/*'] } } }),
    );
    // Alias import sits after the byte cap so a full read would see it.
    const padding = 'x'.repeat(80);
    await writeFile(
      path.join(root, 'src', 'index.ts'),
      `${padding}\nimport { n } from '@/lib/n';\nexport { n };\n`,
    );
    await writeFile(path.join(root, 'src', 'lib', 'n.ts'), 'export const n = 1;\n');

    const uncapped = detectConventions(root, pkg(root));
    expect(uncapped.importStyle).toBe('alias');

    const capped = detectConventions(root, pkg(root), { maxFiles: 200, maxBytesPerFile: 40 });
    expect(capped.pathAliases).toEqual(['@/*']);
    expect(capped.importStyle).toBeUndefined();
  });

  it('keeps scanning when a later dense file can still settle import style', async () => {
    // Five sparse tied files, then one dense alias file last in sort order.
    // Observed density of 2 imports/file would falsely omit under the old capacity
    // heuristic; worst-case capacity must keep reading z-dense.ts.
    const root = await tempDir();
    await mkdir(path.join(root, 'src', 'lib'), { recursive: true });
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'early-stop', devDependencies: { typescript: '5.9.0' } }),
    );
    await writeFile(
      path.join(root, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, paths: { '@/*': ['./src/*'] } } }),
    );
    await writeFile(path.join(root, 'src', 'lib', 'n.ts'), 'export const n = 1;\n');
    for (let index = 0; index < 5; index += 1) {
      const name = `a${String(index)}.ts`;
      await writeFile(
        path.join(root, 'src', name),
        "import { n as rel } from './lib/n';\nimport { n as alias } from '@/lib/n';\nexport { rel, alias };\n",
      );
    }
    const denseImports = Array.from(
      { length: 50 },
      (_, index) => `import { n as a${String(index)} } from '@/lib/n';`,
    ).join('\n');
    await writeFile(
      path.join(root, 'src', 'z-dense.ts'),
      `${denseImports}\nexport const dense = true;\n`,
    );

    expect(detectConventions(root, pkg(root)).importStyle).toBe('alias');
  });

  it('stops early once a winning import style cannot be overturned', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'src'), { recursive: true });
    await writeFile(
      path.join(root, 'package.json'),
      JSON.stringify({ name: 'settled-early', devDependencies: { typescript: '5.9.0' } }),
    );
    await writeFile(
      path.join(root, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true, paths: { '@/*': ['./src/*'] } } }),
    );
    // 117 alias-only imports → even one unread file at 50 relative cannot drop below 70%.
    // Only two sources so remainingFiles is 1 after the first; an extra empty module
    // would keep capacity high enough that the scan would not stop early.
    const settledImports = Array.from(
      { length: 117 },
      (_, index) => `import { n as a${String(index)} } from '@/lib/n';`,
    ).join('\n');
    await writeFile(
      path.join(root, 'src', 'a-settled.ts'),
      `${settledImports}\nexport const settled = true;\n`,
    );
    // 273 cross-folder relatives would flip the style if this file were read.
    const overturnImports = Array.from(
      { length: 273 },
      (_, index) => `import { n as r${String(index)} } from './lib/n';`,
    ).join('\n');
    await writeFile(
      path.join(root, 'src', 'z-relative.ts'),
      `${overturnImports}\nexport const relative = true;\n`,
    );

    expect(detectConventions(root, pkg(root)).importStyle).toBe('alias');
  });
});

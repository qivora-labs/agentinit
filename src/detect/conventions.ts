import { closeSync, openSync, readdirSync, readSync, statSync, type Dirent } from 'node:fs';
import * as path from 'node:path';
import { compareText } from '../compare-text.js';
import { AgentInitError } from '../errors.js';
import type {
  ImportStyle,
  LintFormatTool,
  LintFormatToolId,
  ProjectConventions,
  TestLocation,
} from '../types.js';
import { isSkippedDirectory } from './ignored-directories.js';
import type { PackageJson } from './packages.js';
import { readJsConfig, readTsConfig } from './typescript.js';

const MAX_SOURCE_FILES = 200;
const MAX_BYTES_PER_FILE = 64 * 1024;
/** Worst-case imports assumed per unread file when deciding early stop. */
const MAX_IMPORTS_PER_FILE = 50;
const IMPORT_STYLE_THRESHOLD = 0.7;
const SEPARATE_TEST_ROOTS = new Set(['tests', 'test', '__tests__']);

const ESLINT_CONFIGS = [
  'eslint.config.js',
  'eslint.config.mjs',
  'eslint.config.cjs',
  'eslint.config.ts',
  'eslint.config.mts',
  'eslint.config.cts',
  '.eslintrc.js',
  '.eslintrc.cjs',
  '.eslintrc.yaml',
  '.eslintrc.yml',
  '.eslintrc.json',
  '.eslintrc',
] as const;

const BIOME_CONFIGS = ['biome.json', 'biome.jsonc'] as const;

const PRETTIER_CONFIGS = [
  '.prettierrc',
  '.prettierrc.json',
  '.prettierrc.yml',
  '.prettierrc.yaml',
  '.prettierrc.json5',
  '.prettierrc.js',
  '.prettierrc.cjs',
  '.prettierrc.mjs',
  '.prettierrc.toml',
  'prettier.config.js',
  'prettier.config.mjs',
  'prettier.config.cjs',
  'prettier.config.ts',
] as const;

const OXLINT_CONFIGS = ['.oxlintrc.json', 'oxlint.json'] as const;

/**
 * `import … from '…'`, side-effect `import '…'`, `export … from '…'`, and
 * `require('…')`. No AST dependency (PRD §4.2).
 *
 * The binding list may span lines (Prettier wraps long `import { … }` lists),
 * so it excludes quotes and `;` instead of newlines: a match cannot run past
 * the next string or statement end.
 */
const SPECIFIER_RE =
  /(?:\bimport\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)?|\bexport\s+(?:type\s+)?(?:[^'";]*?\s+from\s+)|\brequire\s*\(\s*)['"]([^'"\n]+)['"]/g;

export interface ConventionScanLimits {
  readonly maxFiles: number;
  readonly maxBytesPerFile: number;
}

export const DEFAULT_CONVENTION_LIMITS = {
  maxFiles: MAX_SOURCE_FILES,
  maxBytesPerFile: MAX_BYTES_PER_FILE,
} as const satisfies ConventionScanLimits;

/**
 * Read-only convention scan. Every field is omitted when unclear.
 * Limits default to 200 files and 64 KB each (PRD §3.3).
 */
export function detectConventions(
  root: string,
  pkgJson: PackageJson,
  limits: ConventionScanLimits = DEFAULT_CONVENTION_LIMITS,
): ProjectConventions {
  const projectRoot = path.resolve(root);
  const pathAliases = detectPathAliases(projectRoot);
  const sources = listSourceFiles(projectRoot, limits.maxFiles);
  // Test files use a dedicated walk so a large `src/` cannot fill the source
  // cap before `tests/` / `test/` / `__tests__/` are visited.
  const testLocation = detectTestLocation(listTestFiles(projectRoot, limits.maxFiles));
  const lintFormatTools = detectLintFormatTools(projectRoot, pkgJson);
  const importStyle = detectImportStyle(projectRoot, sources, pathAliases ?? [], limits);

  const conventions: {
    -readonly [K in keyof ProjectConventions]?: ProjectConventions[K];
  } = {};
  if (pathAliases !== undefined) conventions.pathAliases = pathAliases;
  if (testLocation !== undefined) conventions.testLocation = testLocation;
  if (lintFormatTools !== undefined) conventions.lintFormatTools = lintFormatTools;
  if (importStyle !== undefined) conventions.importStyle = importStyle;
  return conventions;
}

function detectPathAliases(root: string): readonly string[] | undefined {
  const config = readTsConfig(root) ?? readJsConfig(root);
  if (config === null) return undefined;
  const patterns = Object.keys(config.paths).sort(compareText);
  return patterns.length > 0 ? patterns : undefined;
}

function detectTestLocation(sources: readonly string[]): TestLocation | undefined {
  const tests = sources.filter((rel) => isTestFile(path.posix.basename(rel)));
  if (tests.length === 0) return undefined;

  let colocated = 0;
  let separate = 0;
  for (const rel of tests) {
    if (isSeparateTestPath(rel)) separate += 1;
    else colocated += 1;
  }
  if (colocated > separate) return 'colocated';
  if (separate > colocated) return 'separate';
  return undefined;
}

function detectLintFormatTools(
  root: string,
  pkgJson: PackageJson,
): readonly LintFormatTool[] | undefined {
  const tools: LintFormatTool[] = [];
  const eslint = lintTool(
    'eslint',
    firstExisting(root, ESLINT_CONFIGS),
    pkgJson.hasEslintConfig === true || hasDependency(pkgJson, 'eslint'),
  );
  if (eslint !== undefined) tools.push(eslint);

  const biome = lintTool(
    'biome',
    firstExisting(root, BIOME_CONFIGS),
    hasDependency(pkgJson, '@biomejs/biome') || hasDependency(pkgJson, 'biome'),
  );
  if (biome !== undefined) tools.push(biome);

  const prettier = lintTool(
    'prettier',
    firstExisting(root, PRETTIER_CONFIGS),
    pkgJson.hasPrettierConfig === true || hasDependency(pkgJson, 'prettier'),
  );
  if (prettier !== undefined) tools.push(prettier);

  const oxlint = lintTool(
    'oxlint',
    firstExisting(root, OXLINT_CONFIGS),
    hasDependency(pkgJson, 'oxlint'),
  );
  if (oxlint !== undefined) tools.push(oxlint);

  if (tools.length === 0) return undefined;
  tools.sort((left, right) => compareText(left.id, right.id));
  return tools;
}

function lintTool(
  id: LintFormatToolId,
  configPath: string | undefined,
  signaled: boolean,
): LintFormatTool | undefined {
  if (configPath !== undefined) return { id, configPath };
  if (signaled) return { id, configPath: 'package.json' };
  return undefined;
}

function detectImportStyle(
  root: string,
  sources: readonly string[],
  pathAliases: readonly string[],
  limits: ConventionScanLimits,
): ImportStyle | undefined {
  const matchers = aliasMatchers(pathAliases);
  let alias = 0;
  let relative = 0;

  for (let index = 0; index < sources.length; index += 1) {
    const text = readCapped(path.join(root, sources[index] ?? ''), limits.maxBytesPerFile);
    for (const specifier of extractSpecifiers(text)) {
      const kind = classifySpecifier(specifier, matchers);
      if (kind === 'alias') alias += 1;
      else if (kind === 'relative') relative += 1;
    }

    const remainingFiles = sources.length - index - 1;
    if (isImportStyleSettled(alias, relative, remainingFiles)) break;
  }

  return chooseImportStyle(alias, relative);
}

function chooseImportStyle(alias: number, relative: number): ImportStyle | undefined {
  const total = alias + relative;
  if (total === 0) return undefined;
  if (alias / total >= IMPORT_STYLE_THRESHOLD) return 'alias';
  if (relative / total >= IMPORT_STYLE_THRESHOLD) return 'relative';
  return undefined;
}

/**
 * Settled when the eventual report cannot change even if every remaining file
 * has MAX_IMPORTS_PER_FILE imports of the losing style. Always use that
 * worst-case capacity — observed density underestimates remaining files and
 * can falsely omit a style that a later dense file would settle.
 */
function isImportStyleSettled(alias: number, relative: number, remainingFiles: number): boolean {
  const total = alias + relative;
  if (total === 0) return false;
  const capacity = remainingFiles * MAX_IMPORTS_PER_FILE;
  if (capacity === 0) return true;

  const majority = Math.max(alias, relative);
  const minority = Math.min(alias, relative);
  if (majority / total >= IMPORT_STYLE_THRESHOLD) {
    return majority / (total + capacity) >= IMPORT_STYLE_THRESHOLD;
  }
  const bestMajority = (majority + capacity) / (total + capacity);
  const bestMinority = (minority + capacity) / (total + capacity);
  return bestMajority < IMPORT_STYLE_THRESHOLD && bestMinority < IMPORT_STYLE_THRESHOLD;
}

function classifySpecifier(
  specifier: string,
  matchers: readonly AliasMatcher[],
): ImportStyle | 'skip' {
  if (matchers.some((matcher) => matcher(specifier))) return 'alias';
  if (!specifier.startsWith('.')) return 'skip';
  return isCrossFolderRelative(specifier) ? 'relative' : 'skip';
}

/** Same-folder `./foo` is skipped; `./dir/foo` and `../foo` count. */
function isCrossFolderRelative(specifier: string): boolean {
  if (specifier.startsWith('../') || specifier === '..') return true;
  if (!specifier.startsWith('./')) return false;
  const rest = specifier.slice(2);
  return rest.includes('/');
}

type AliasMatcher = (specifier: string) => boolean;

function aliasMatchers(patterns: readonly string[]): AliasMatcher[] {
  const matchers: AliasMatcher[] = [];
  for (const pattern of patterns) {
    if (pattern.endsWith('/*') || pattern.endsWith('*')) {
      // Bare `*` yields an empty prefix; `startsWith('')` is always true and
      // would force every import to count as alias.
      const prefix = pattern.slice(0, -1);
      if (prefix.length === 0) continue;
      matchers.push((specifier) => specifier.startsWith(prefix));
      continue;
    }
    matchers.push((specifier) => specifier === pattern || specifier.startsWith(`${pattern}/`));
  }
  return matchers;
}

function extractSpecifiers(text: string): string[] {
  const found: string[] = [];
  SPECIFIER_RE.lastIndex = 0;
  for (;;) {
    const match = SPECIFIER_RE.exec(text);
    if (match === null) break;
    const specifier = match[1];
    if (specifier !== undefined && specifier.length > 0) found.push(specifier);
  }
  return found;
}

/**
 * Source files under the project root, POSIX-relative, sorted, capped at
 * `maxFiles`. Skips the same directories as the layout scan.
 */
export function listSourceFiles(root: string, maxFiles: number = MAX_SOURCE_FILES): string[] {
  const files: string[] = [];
  collectSourceFiles(root, '', files, maxFiles);
  files.sort(compareText);
  return files.slice(0, maxFiles);
}

/**
 * `*.test.*` / `*.spec.*` files only. Visits known separate test roots first,
 * then the rest of the tree, so non-test sources never consume the cap and a
 * large `src/` cannot hide `tests/`.
 */
function listTestFiles(root: string, maxFiles: number): string[] {
  const files: string[] = [];
  const walkedRoots = new Set<string>();

  for (const rel of preferredSeparateTestRoots()) {
    if (files.length >= maxFiles) break;
    collectTestFiles(path.join(root, rel), rel, files, maxFiles);
    walkedRoots.add(rel);
  }
  collectTestFiles(root, '', files, maxFiles, walkedRoots);
  files.sort(compareText);
  return files.slice(0, maxFiles);
}

function preferredSeparateTestRoots(): string[] {
  const roots: string[] = [];
  for (const name of SEPARATE_TEST_ROOTS) {
    roots.push(name);
    roots.push(`src/${name}`);
  }
  return roots.sort(compareText);
}

function collectSourceFiles(
  directory: string,
  relative: string,
  files: string[],
  maxFiles: number,
): void {
  if (files.length >= maxFiles) return;
  // Sorted walk so the capped set is stable across operating systems.
  const entries = readDirectory(directory).sort((left, right) => compareText(left.name, right.name));
  for (const entry of entries) {
    if (files.length >= maxFiles) return;
    if (entry.isDirectory()) {
      if (isSkippedDirectory(entry.name)) continue;
      const next = relative === '' ? entry.name : `${relative}/${entry.name}`;
      collectSourceFiles(path.join(directory, entry.name), next, files, maxFiles);
      continue;
    }
    if (!entry.isFile() || !isSourceFile(entry.name)) continue;
    files.push(relative === '' ? entry.name : `${relative}/${entry.name}`);
  }
}

function collectTestFiles(
  directory: string,
  relative: string,
  files: string[],
  maxFiles: number,
  skipRoots: ReadonlySet<string> = new Set(),
): void {
  if (files.length >= maxFiles) return;
  if (relative !== '' && skipRoots.has(relative)) return;
  const entries = readDirectory(directory).sort((left, right) => compareText(left.name, right.name));
  for (const entry of entries) {
    if (files.length >= maxFiles) return;
    if (entry.isDirectory()) {
      if (isSkippedDirectory(entry.name)) continue;
      const next = relative === '' ? entry.name : `${relative}/${entry.name}`;
      if (skipRoots.has(next)) continue;
      collectTestFiles(path.join(directory, entry.name), next, files, maxFiles, skipRoots);
      continue;
    }
    if (!entry.isFile() || !isSourceFile(entry.name) || !isTestFile(entry.name)) continue;
    files.push(relative === '' ? entry.name : `${relative}/${entry.name}`);
  }
}

function isSeparateTestPath(rel: string): boolean {
  const parts = rel.split('/');
  const rootName = parts[0];
  if (rootName !== undefined && SEPARATE_TEST_ROOTS.has(rootName)) return true;
  // `src/tests/…` etc. still counts as a dedicated test tree.
  if (parts[0] === 'src' && parts[1] !== undefined && SEPARATE_TEST_ROOTS.has(parts[1])) {
    return true;
  }
  return false;
}

function isTestFile(name: string): boolean {
  return /\.(?:test|spec)\./.test(name);
}

function isSourceFile(name: string): boolean {
  if (name.endsWith('.tsx') || name.endsWith('.jsx')) return true;
  if (name.endsWith('.mjs') || name.endsWith('.cjs')) return true;
  if (name.endsWith('.ts') && !name.endsWith('.d.ts')) return true;
  return name.endsWith('.js');
}

function firstExisting(root: string, candidates: readonly string[]): string | undefined {
  for (const candidate of candidates) {
    if (isFile(path.join(root, candidate))) return candidate;
  }
  return undefined;
}

function hasDependency(pkgJson: PackageJson, name: string): boolean {
  return (
    pkgJson.dependencies?.[name] !== undefined || pkgJson.devDependencies?.[name] !== undefined
  );
}

function readCapped(filePath: string, maxBytes: number): string {
  let fd: number;
  try {
    fd = openSync(filePath, 'r');
  } catch (error) {
    if (nodeErrorCode(error) === 'ENOENT') return '';
    throw new AgentInitError(`Cannot read ${filePath}.`);
  }
  try {
    const buffer = Buffer.alloc(maxBytes);
    const bytesRead = readSync(fd, buffer, 0, maxBytes, 0);
    return buffer.toString('utf8', 0, bytesRead);
  } finally {
    closeSync(fd);
  }
}

function readDirectory(directory: string): Dirent[] {
  try {
    return readdirSync(directory, { withFileTypes: true });
  } catch (error) {
    if (nodeErrorCode(error) === 'ENOENT') return [];
    throw new AgentInitError(`Cannot read ${directory}.`);
  }
}

function isFile(target: string): boolean {
  try {
    return statSync(target).isFile();
  } catch {
    return false;
  }
}

function nodeErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

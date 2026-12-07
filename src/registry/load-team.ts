import { glob } from 'tinyglobby';
import { readFile, stat } from 'node:fs/promises';
import * as path from 'node:path';
import { AgentInitError } from '../errors.js';
import { checkFragments, type RegistryProblem } from './check.js';
import { mergeRegistries, type MergeIssue } from './merge.js';
import type { Registry } from './load.js';
import { parseFragment, type Fragment } from './parse.js';

export const TEAM_FRAGMENTS_DIR = '.agentinit/fragments';

export interface TeamFragmentIssue {
  readonly path: string;
  readonly message: string;
}

export interface LoadTeamFragmentsResult {
  /** Fragments that parsed and passed location / duplicate checks. */
  readonly fragments: readonly Fragment[];
  readonly errors: readonly TeamFragmentIssue[];
}

export interface TeamRegistryResult {
  readonly registry: Registry;
  readonly team: readonly Fragment[];
  readonly errors: readonly TeamFragmentIssue[];
  readonly warnings: readonly RegistryProblem[];
}

interface LoadedTeamFile {
  relativePath: string;
  projectPath: string;
  fragment: Fragment | undefined;
  errors: TeamFragmentIssue[];
}

/**
 * Read flat `.agentinit/fragments/*.md`. Missing folder → empty list.
 * Parse/location/duplicate problems are returned; this does not throw for
 * invalid fragment content (disk failures still throw).
 */
export async function loadTeamFragments(projectRoot: string): Promise<LoadTeamFragmentsResult> {
  const dir = path.resolve(projectRoot, ...TEAM_FRAGMENTS_DIR.split('/'));
  if ((await teamDirectory(dir)) === 'missing') {
    return { fragments: [], errors: [] };
  }

  const relativePaths = await listTeamFragmentPaths(dir);
  const files: LoadedTeamFile[] = [];
  for (const relativePath of relativePaths) {
    files.push(await readTeamFragmentFile(dir, relativePath));
  }

  const firstSeen = new Map<string, string>();
  const duplicateIds = new Set<string>();
  for (const file of files) {
    if (file.fragment === undefined) continue;
    const id = file.fragment.meta.id;
    const previous = firstSeen.get(id);
    if (previous === undefined) {
      firstSeen.set(id, file.projectPath);
      continue;
    }
    duplicateIds.add(id);
    file.errors.push({
      path: file.projectPath,
      message: `duplicate id "${id}" (first seen at ${previous})`,
    });
  }

  for (const file of files) {
    if (file.fragment === undefined) continue;
    if (!duplicateIds.has(file.fragment.meta.id)) continue;
    const first = firstSeen.get(file.fragment.meta.id);
    if (first === undefined || first === file.projectPath) {
      file.errors.push({
        path: file.projectPath,
        message: `duplicate id "${file.fragment.meta.id}"`,
      });
    }
  }

  const fragments: Fragment[] = [];
  const errors: TeamFragmentIssue[] = [];
  for (const file of files) {
    errors.push(...file.errors);
    if (file.fragment !== undefined && file.errors.length === 0) {
      fragments.push(file.fragment);
    }
  }
  return { fragments, errors };
}

/**
 * Load team fragments, run content checks (freshness skipped for team), drop
 * invalid ones, then pure-merge into `bundled`. Reference checks use the
 * merged id set.
 */
export async function loadMergedRegistry(
  bundled: Registry,
  projectRoot: string,
  today: string,
): Promise<TeamRegistryResult> {
  const loaded = await loadTeamFragments(projectRoot);
  return validateAndMergeTeamRegistry(bundled, loaded.fragments, today, loaded.errors);
}

/**
 * Pure validation + merge for already-loaded team fragments.
 */
export function validateAndMergeTeamRegistry(
  bundled: Registry,
  team: readonly Fragment[],
  today: string,
  priorErrors: readonly TeamFragmentIssue[] = [],
): TeamRegistryResult {
  const problems = checkFragments(team, today);
  const errorPaths = new Set(
    problems.filter((problem) => problem.severity === 'error').map((problem) => problem.path),
  );
  const warnings = problems.filter((problem) => problem.severity === 'warning');
  const contentErrors: TeamFragmentIssue[] = problems
    .filter((problem) => problem.severity === 'error')
    .map((problem) => ({ path: problem.path, message: problem.message }));

  const contentValid = team.filter((fragment) => !errorPaths.has(fragment.sourcePath));
  const merged = mergeRegistries(bundled, contentValid);
  const refErrorPaths = new Set(merged.errors.map((issue) => issue.path));
  const refValid = contentValid.filter((fragment) => !refErrorPaths.has(fragment.sourcePath));
  const registry =
    refValid.length === contentValid.length
      ? merged.registry
      : mergeRegistries(bundled, refValid).registry;

  return {
    registry,
    team: refValid,
    errors: [...priorErrors, ...contentErrors, ...toTeamIssues(merged.errors)],
    warnings,
  };
}

function toTeamIssues(issues: readonly MergeIssue[]): TeamFragmentIssue[] {
  return issues.map((issue) => ({ path: issue.path, message: issue.message }));
}

async function teamDirectory(dir: string): Promise<'missing' | 'present'> {
  try {
    const info = await stat(dir);
    if (!info.isDirectory()) {
      throw new AgentInitError(`Not a directory: ${TEAM_FRAGMENTS_DIR}`);
    }
    return 'present';
  } catch (error) {
    if (error instanceof AgentInitError) throw error;
    if (nodeErrorCode(error) === 'ENOENT') return 'missing';
    throw new AgentInitError(`Cannot read team fragments directory: ${TEAM_FRAGMENTS_DIR}`);
  }
}

async function listTeamFragmentPaths(dir: string): Promise<string[]> {
  // Flat layout only: category comes from frontmatter (no nested folders).
  const matches = await glob('*.md', {
    cwd: dir,
    absolute: false,
    dot: false,
    onlyFiles: true,
  });
  return [...new Set(matches.map(toPosix))].sort(comparePath);
}

async function readTeamFragmentFile(dir: string, relativePath: string): Promise<LoadedTeamFile> {
  const projectPath = `${TEAM_FRAGMENTS_DIR}/${relativePath}`;
  const file: LoadedTeamFile = {
    relativePath,
    projectPath,
    fragment: undefined,
    errors: [],
  };

  let text: string;
  try {
    text = await readFile(path.resolve(dir, relativePath), 'utf8');
  } catch (error) {
    if (nodeErrorCode(error) === undefined) throw error;
    file.errors.push({ path: projectPath, message: 'cannot read file' });
    return file;
  }

  try {
    file.fragment = parseFragment(text, projectPath, { source: 'team' });
  } catch (error) {
    if (error instanceof AgentInitError) {
      for (const line of error.message.split('\n')) {
        const detail = stripPathPrefix(line, projectPath);
        file.errors.push({ path: projectPath, message: detail });
      }
      return file;
    }
    throw error;
  }

  file.errors.push(...locationErrors(projectPath, relativePath, file.fragment));
  return file;
}

function locationErrors(
  projectPath: string,
  relativePath: string,
  fragment: Fragment,
): TeamFragmentIssue[] {
  if (relativePath.includes('/')) {
    return [{ path: projectPath, message: 'expected a flat .agentinit/fragments/<id>.md path' }];
  }
  const expectedFile = `${fragment.meta.id}.md`;
  if (relativePath !== expectedFile) {
    return [
      {
        path: projectPath,
        message: `file name "${relativePath}" does not match id "${fragment.meta.id}"`,
      },
    ];
  }
  return [];
}

function stripPathPrefix(line: string, projectPath: string): string {
  const prefix = `${projectPath}: `;
  return line.startsWith(prefix) ? line.slice(prefix.length) : line;
}

function comparePath(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function toPosix(filePath: string): string {
  return filePath.replaceAll('\\', '/');
}

function nodeErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

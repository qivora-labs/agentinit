import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ALWAYS_ON_TOKEN_LIMIT } from '../../src/plan/tokens.js';
import { runCli } from '../helpers/run.js';
import { createTempProject, listFiles, treeText } from './project.js';

const temp = createTempProject('agentinit-output-');

afterEach(() => temp.cleanup());

const SNAPSHOT_FIXTURES = ['next15-src', 'vite-react', 'express-ts', 'next15-src-js'] as const;

describe('output', () => {
  it('Every generated Cursor, Claude, Windsurf, and Copilot file matches its format in §5.4 and the scope mapping in §5.3', async () => {
    for (const name of SNAPSHOT_FIXTURES) {
      const dir = await temp.copyFixture(name);
      const result = await runCli(['init', '--yes', '--cwd', dir]);
      expect(result.code, name).toBe(0);
      expect(result.stderr, name).not.toContain('This is a bug');
      expect(alwaysOnTokens(result.stdout), name).toBeLessThanOrEqual(ALWAYS_ON_TOKEN_LIMIT);
      await assertAgentFormats(dir);
      const tree = await treeText(dir);
      await expect(tree).toMatchFileSnapshot(`../__snapshots__/e2e/${name}.txt`);
    }
  });

  it('AGENTS.md includes Project conventions only when detection found facts', async () => {
    const plain = await readFile(path.join(await initFixture('next15-src'), 'AGENTS.md'), 'utf8');
    expect(plain).not.toContain('## Project conventions');

    const withAlias = await readFile(
      path.join(await initFixture('next15-src-js'), 'AGENTS.md'),
      'utf8',
    );
    expect(withAlias).toContain('## Project conventions');
    expect(withAlias).toContain(
      '- **PREFER** the `@/*` alias for cross-folder imports when it fits.',
    );
    const commands = withAlias.indexOf('## Project commands');
    const conventions = withAlias.indexOf('## Project conventions');
    const architecture = withAlias.indexOf('## Architecture');
    expect(commands).toBeGreaterThan(-1);
    expect(conventions).toBeGreaterThan(commands);
    expect(architecture).toBeGreaterThan(conventions);
  });

  it('Globs resolve correctly for src/ and root layouts and always use forward slashes', async () => {
    const src = await initFixture('next15-src');
    await assertAppRouterGlobs(src, 'src/app', 'typescript');
    await assertNoBackslashes(src);

    const root = await initFixture('next-app-no-src');
    await assertAppRouterGlobs(root, 'app', 'typescript');
    await assertNoBackslashes(root);

    const js = await initFixture('next15-src-js');
    await assertAppRouterGlobs(js, 'src/app', 'javascript');
    await assertNoBackslashes(js);

    const mixed = await initFixture('mixed-allowjs');
    await assertAppRouterGlobs(mixed, 'src/app', 'allowJs');
    await assertNoBackslashes(mixed);
  });

  it('AGENTS.md lists only scripts that exist, using the detected package manager', async () => {
    const next = await readFile(path.join(await initFixture('next15-src'), 'AGENTS.md'), 'utf8');
    expect(next).toContain('- `pnpm build`');
    expect(next).toContain('- `pnpm dev`');
    expect(next).toContain('- `pnpm lint`');
    expect(next).not.toContain('pnpm start');
    expect(next).not.toContain('pnpm test');
    expect(next).not.toContain('pnpm typecheck');
    expect(next).not.toContain('npm run');

    const express = await readFile(path.join(await initFixture('express-ts'), 'AGENTS.md'), 'utf8');
    expect(express).toContain('- `npm run build`');
    expect(express).toContain('- `npm run dev`');
    expect(express).toContain('- `npm run lint`');
    expect(express).not.toContain('npm run start');
    expect(express).not.toContain('npm run test');
    expect(express).not.toContain('pnpm ');
  });

  it('Windsurf-only init writes .devin/skills workflows with §5.4 frontmatter', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['init', '--yes', '--agents', 'windsurf', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await generatedFiles(dir);
    const skills = files.filter(
      (file) => file.startsWith('.devin/skills/') && file.endsWith('/SKILL.md'),
    );
    expect(skills.length).toBeGreaterThan(0);
    expect(files.some((file) => file.startsWith('.windsurf/workflows/'))).toBe(false);
    expect(files.some((file) => file.startsWith('.claude/skills/'))).toBe(false);
    for (const file of skills) {
      assertSkill(file, await readFile(path.join(dir, file), 'utf8'));
    }
  });

  it('Antigravity-only init writes .agents rules with a known trigger, workflow skills, and nothing else agent-specific', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['init', '--yes', '--agents', 'antigravity', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await generatedFiles(dir);
    const rules = files.filter((file) => file.startsWith('.agents/rules/'));
    expect(rules.length).toBeGreaterThan(0);
    for (const file of rules) {
      expect(file).toMatch(/^\.agents\/rules\/agentinit-[a-z0-9-]+\.md$/u);
      assertAntigravityRule(file, await readFile(path.join(dir, file), 'utf8'));
    }
    const skills = files.filter((file) => file.startsWith('.agents/skills/'));
    expect(skills).toContain('.agents/skills/new-feature/SKILL.md');
    for (const file of skills) {
      expect(file).toMatch(/^\.agents\/skills\/[a-z0-9-]+\/SKILL\.md$/u);
      assertSkill(file, await readFile(path.join(dir, file), 'utf8'));
    }
    expect(files.filter((file) => !file.startsWith('.agents/'))).toEqual(['AGENTS.md', 'ARCHITECTURE.md']);
    await expect(await treeText(dir)).toMatchFileSnapshot('../__snapshots__/e2e/next15-src-antigravity.txt');
  });

  it.each([
    { agents: 'antigravity,windsurf', absent: '.devin/skills/', snapshot: 'next15-src-antigravity-windsurf' },
    { agents: 'antigravity,claude', absent: '.cursor/skills/', snapshot: 'next15-src-antigravity-claude' },
  ])('init --agents $agents writes each workflow once per native skill folder', async ({ agents, absent, snapshot }) => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--agents', agents, '--cwd', dir])).code).toBe(0);
    const files = await generatedFiles(dir);
    expect(files).toContain('.agents/skills/new-feature/SKILL.md');
    expect(files.some((file) => file.startsWith(absent))).toBe(false);
    await assertAgentFormats(dir, { claude: agents.includes('claude'), copilot: false });
    await expect(await treeText(dir)).toMatchFileSnapshot(`../__snapshots__/e2e/${snapshot}.txt`);
  });

  it('Cursor with Antigravity writes workflow skills only under .agents/skills', async () => {
    const dir = await temp.copyFixture('next15-src');
    expect((await runCli(['init', '--yes', '--agents', 'cursor,antigravity', '--cwd', dir])).code).toBe(0);
    const files = await generatedFiles(dir);
    expect(files.filter((file) => file.endsWith('/SKILL.md')).every((file) => file.startsWith('.agents/skills/'))).toBe(
      true,
    );
    expect(files).toContain('.agents/skills/new-feature/SKILL.md');
  });

  it('preselects Antigravity under --yes when .agents/rules exists', async () => {
    const dir = await temp.copyFixture('next15-src');
    await mkdir(path.join(dir, '.agents/rules'), { recursive: true });
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const files = await generatedFiles(dir);
    expect(files).toContain('.agents/rules/agentinit-nextjs-app-router.md');
    expect(files.some((file) => file.startsWith('.cursor/'))).toBe(false);
  });

  it('does not add Antigravity under --yes when .agents holds only skills', async () => {
    const dir = await temp.copyFixture('next15-src');
    await mkdir(path.join(dir, '.agents/skills/review'), { recursive: true });
    await writeFile(path.join(dir, '.agents/skills/review/SKILL.md'), '---\nname: review\n---\n');
    expect((await runCli(['init', '--yes', '--cwd', dir])).code).toBe(0);
    const files = await generatedFiles(dir);
    expect(files.some((file) => file.startsWith('.agents/rules/'))).toBe(false);
    expect(files).toContain('.cursor/rules/agentinit-nextjs-app-router.mdc');
  });

  it('skips Windsurf skills when Claude Code is also selected', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['init', '--yes', '--agents', 'windsurf,claude', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await generatedFiles(dir);
    expect(files.some((file) => file.startsWith('.devin/skills/'))).toBe(false);
    const skills = files.filter(
      (file) => file.startsWith('.claude/skills/') && file.endsWith('/SKILL.md'),
    );
    expect(skills.length).toBeGreaterThan(0);
    expect(files.some((file) => file.startsWith('.windsurf/workflows/'))).toBe(false);
    for (const file of skills) {
      assertSkill(file, await readFile(path.join(dir, file), 'utf8'));
    }
  });

  it('Copilot-only init writes .github/skills workflows with §5.4 frontmatter', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['init', '--yes', '--agents', 'copilot', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await generatedFiles(dir);
    const skills = files.filter(
      (file) => file.startsWith('.github/skills/') && file.endsWith('/SKILL.md'),
    );
    expect(skills.length).toBeGreaterThan(0);
    expect(files.some((file) => file.startsWith('.github/prompts/'))).toBe(false);
    for (const file of skills) {
      assertSkill(file, await readFile(path.join(dir, file), 'utf8'));
    }
  });

  it('Cursor-only init writes .cursor/skills workflows with §5.4 frontmatter', async () => {
    const dir = await temp.copyFixture('next15-src');
    const result = await runCli(['init', '--yes', '--agents', 'cursor', '--cwd', dir]);
    expect(result.code).toBe(0);
    const files = await generatedFiles(dir);
    const skills = files.filter(
      (file) => file.startsWith('.cursor/skills/') && file.endsWith('/SKILL.md'),
    );
    expect(skills.length).toBeGreaterThan(0);
    expect(files.some((file) => file.startsWith('.claude/skills/'))).toBe(false);
    expect(files.some((file) => file.startsWith('.cursor/commands/'))).toBe(false);
    for (const file of skills) {
      assertSkill(file, await readFile(path.join(dir, file), 'utf8'));
    }
  });
});

const APP_ROUTER_GLOBS = {
  cursor: '.cursor/rules/agentinit-nextjs-app-router.mdc',
  claude: '.claude/rules/agentinit-nextjs-app-router.md',
  windsurf: '.windsurf/rules/agentinit-nextjs-app-router.md',
  copilot: '.github/instructions/agentinit-nextjs-app-router.instructions.md',
} as const;

type GlobMode = 'typescript' | 'javascript' | 'allowJs';

async function assertAppRouterGlobs(
  root: string,
  prefix: 'src/app' | 'app',
  mode: GlobMode,
): Promise<void> {
  const patterns =
    mode === 'javascript'
      ? [`${prefix}/**/*.js`, `${prefix}/**/*.jsx`]
      : mode === 'allowJs'
        ? [
            `${prefix}/**/*.ts`,
            `${prefix}/**/*.js`,
            `${prefix}/**/*.tsx`,
            `${prefix}/**/*.jsx`,
          ]
        : [`${prefix}/**/*.ts`, `${prefix}/**/*.tsx`];
  const joined = patterns.join(',');
  const cursor = await readFile(path.join(root, APP_ROUTER_GLOBS.cursor), 'utf8');
  const claude = await readFile(path.join(root, APP_ROUTER_GLOBS.claude), 'utf8');
  const windsurf = await readFile(path.join(root, APP_ROUTER_GLOBS.windsurf), 'utf8');
  const copilot = await readFile(path.join(root, APP_ROUTER_GLOBS.copilot), 'utf8');
  expect(cursor).toContain(`globs: ${joined}`);
  for (const pattern of patterns) {
    expect(claude).toContain(`  - "${pattern}"`);
  }
  expect(windsurf).toContain(`globs: ${joined}`);
  expect(copilot).toContain(`applyTo: "${joined}"`);
  if (mode === 'javascript') {
    expect(cursor).not.toContain(`${prefix}/**/*.ts`);
    expect(cursor).not.toContain(`${prefix}/**/*.tsx`);
  }
  if (prefix === 'app') {
    expect(cursor).not.toContain('src/app/');
    expect(claude).not.toContain('src/app/');
    expect(windsurf).not.toContain('src/app/');
    expect(copilot).not.toContain('src/app/');
  }
}

async function initFixture(name: string): Promise<string> {
  const dir = await temp.copyFixture(name);
  const result = await runCli(['init', '--yes', '--cwd', dir]);
  expect(result.code, name).toBe(0);
  return dir;
}

function alwaysOnTokens(stdout: string): number {
  const match = /Always-on tokens: (\d+)/u.exec(stdout);
  expect(match, 'Always-on tokens line').not.toBeNull();
  const raw = match?.[1];
  expect(raw).toBeDefined();
  return Number(raw);
}

async function assertNoBackslashes(root: string): Promise<void> {
  for (const file of await generatedFiles(root)) {
    const text = await readFile(path.join(root, file), 'utf8');
    expect(text, file).not.toContain('\\');
  }
}

async function assertAgentFormats(
  root: string,
  entries: { readonly claude: boolean; readonly copilot: boolean } = { claude: true, copilot: true },
): Promise<void> {
  const files = await generatedFiles(root);
  if (entries.claude) {
    expect(files).toContain('CLAUDE.md');
    const claude = await readFile(path.join(root, 'CLAUDE.md'), 'utf8');
    expect(claude).toContain('@AGENTS.md');
  }
  if (entries.copilot) {
    expect(files).toContain('.github/copilot-instructions.md');
    const copilot = await readFile(path.join(root, '.github/copilot-instructions.md'), 'utf8');
    expect(copilot).toContain('AGENTS.md');
  }

  for (const file of files) {
    const text = await readFile(path.join(root, file), 'utf8');
    expect(text, file).not.toContain('\\');
    if (file.startsWith('.cursor/rules/') && file.endsWith('.mdc')) assertCursorRule(file, text);
    else if (file.startsWith('.claude/rules/')) assertClaudeRule(file, text);
    else if (
      (file.startsWith('.claude/skills/') || file.startsWith('.cursor/skills/')) &&
      file.endsWith('/SKILL.md')
    ) {
      assertSkill(file, text);
    }
    else if (file.startsWith('.windsurf/rules/')) assertWindsurfRule(file, text);
    else if (file.startsWith('.agents/rules/')) assertAntigravityRule(file, text);
    else if (file.startsWith('.agents/skills/') && file.endsWith('/SKILL.md')) assertSkill(file, text);
    else if (file.startsWith('.devin/skills/') && file.endsWith('/SKILL.md')) assertSkill(file, text);
    else if (file.startsWith('.github/instructions/') && file.endsWith('.instructions.md')) {
      assertCopilotInstruction(file, text);
    } else if (file.startsWith('.github/skills/') && file.endsWith('/SKILL.md')) {
      assertSkill(file, text);
    }
  }
}

function assertCursorRule(file: string, text: string): void {
  const frontmatter = requireFrontmatter(file, text);
  expect(frontmatter.alwaysApply, file).toBe(false);
  if ('globs' in frontmatter) {
    expect(typeof frontmatter.globs, file).toBe('string');
    expect(frontmatter.globs, file).not.toContain('\\');
    expect(typeof frontmatter.description, file).toBe('string');
    return;
  }
  if ('description' in frontmatter) {
    expect(typeof frontmatter.description, file).toBe('string');
  }
}

function assertClaudeRule(file: string, text: string): void {
  const frontmatter = requireFrontmatter(file, text);
  expect(Array.isArray(frontmatter.paths), file).toBe(true);
  const paths = frontmatter.paths as unknown[];
  expect(paths.length, file).toBeGreaterThan(0);
  for (const pattern of paths) {
    expect(typeof pattern, file).toBe('string');
    expect(pattern, file).not.toContain('\\');
  }
}

function assertSkill(file: string, text: string): void {
  const frontmatter = requireFrontmatter(file, text);
  expect(typeof frontmatter.name, file).toBe('string');
  expect(typeof frontmatter.description, file).toBe('string');
  expect(frontmatter['disable-model-invocation'], file).toBe(true);
  if (file.startsWith('.devin/skills/') || file.startsWith('.claude/skills/') || file.startsWith('.agents/skills/')) {
    expect(frontmatter.triggers, file).toEqual(['user']);
  }
  if (file.startsWith('.agents/skills/') && !file.startsWith('.agents/skills/agentinit-')) {
    expect(frontmatter.description, file).toMatch(/^Run only when the user asks\. /u);
  }
}

function assertWindsurfRule(file: string, text: string): void {
  const frontmatter = requireFrontmatter(file, text);
  expect(['glob', 'model_decision', 'manual'], file).toContain(frontmatter.trigger);
  if (frontmatter.trigger === 'glob') {
    expect(typeof frontmatter.globs, file).toBe('string');
    expect(frontmatter.globs, file).not.toContain('\\');
  }
  if (frontmatter.trigger === 'model_decision') {
    expect(typeof frontmatter.description, file).toBe('string');
  }
}

/** Antigravity silently discards a rule without a known trigger. */
function assertAntigravityRule(file: string, text: string): void {
  const frontmatter = requireFrontmatter(file, text);
  expect(['glob', 'model_decision'], file).toContain(frontmatter.trigger);
  if (frontmatter.trigger === 'glob') {
    expect(typeof frontmatter.globs, file).toBe('string');
    expect(frontmatter.globs, file).not.toContain('\\');
  }
  if (frontmatter.trigger === 'model_decision') {
    expect(typeof frontmatter.description, file).toBe('string');
  }
  expect(new TextEncoder().encode(text).length, file).toBeLessThan(24_000);
}

function assertCopilotInstruction(file: string, text: string): void {
  const frontmatter = requireFrontmatter(file, text);
  expect(typeof frontmatter.description, file).toBe('string');
  if ('applyTo' in frontmatter) {
    expect(typeof frontmatter.applyTo, file).toBe('string');
    expect(frontmatter.applyTo, file).not.toContain('\\');
  }
}

function requireFrontmatter(file: string, text: string): Record<string, unknown> {
  expect(text.startsWith('---\n'), file).toBe(true);
  const end = text.indexOf('\n---\n', 4);
  expect(end, file).toBeGreaterThan(3);
  const parsed: unknown = parse(text.slice(4, end));
  expect(parsed, file).toBeTypeOf('object');
  if (parsed === null || typeof parsed !== 'object') throw new Error(`${file}: frontmatter is not a record`);
  return parsed as Record<string, unknown>;
}

async function generatedFiles(root: string): Promise<string[]> {
  const files = await listFiles(root);
  return files.filter((file) => {
    if (file === 'AGENTS.md' || file === 'ARCHITECTURE.md' || file === 'CLAUDE.md') return true;
    return (
      file.startsWith('.cursor/') ||
      file.startsWith('.claude/') ||
      file.startsWith('.windsurf/') ||
      file.startsWith('.devin/') ||
      file.startsWith('.github/') ||
      file.startsWith('.agents/')
    );
  });
}

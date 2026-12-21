import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import { AgentInitError } from '../../src/errors.js';
import { buildPlan } from '../../src/plan/build-plan.js';
import { renderTargetContext } from '../../src/plan/render.js';
import { copilotAdapter } from '../../src/targets/copilot.js';
import type { FileOp } from '../../src/types.js';
import { layeredFragment, profile, resolved, ruleFragment, workflowFragment } from '../plan/helpers.js';

const GLOB_DESCRIPTION =
  'React Server Components by default, strict client boundaries, and App Router data conventions.';

function content(ops: readonly FileOp[], path: string): string {
  const found = ops.find((op) => op.path === path);
  if (found === undefined) throw new Error(`missing ${path}`);
  return found.content;
}

function frontmatter(text: string): string {
  const match = /^---\n([\s\S]*?)\n---/u.exec(text);
  const body = match?.[1];
  if (body === undefined) throw new Error('missing frontmatter');
  return body;
}

function instruction(scope: 'glob' | 'auto', globs: readonly string[], srcDir: '' | 'src' = 'src'): string {
  return content(
    copilotAdapter(
      renderTargetContext(
        profile({ srcDir }),
        resolved([
          layeredFragment(),
          ruleFragment({
            id: 'app-router',
            name: 'App Router',
            category: 'framework',
            scope,
            order: 30,
            description: 'File scoped rule.',
            globs: [...globs],
            body: 'RULE',
          }),
        ]),
      ),
    ),
    '.github/instructions/agentinit-app-router.instructions.md',
  );
}

describe('copilotAdapter', () => {
  const ctx = renderTargetContext(
    profile(),
    resolved(
      [
        layeredFragment(),
        ruleFragment({
          id: 'typescript-strict',
          name: 'TypeScript strict',
          category: 'language',
          scope: 'always',
          order: 20,
          body: 'ALWAYS_RULE',
          description: 'Strict TypeScript for application and test code.',
        }),
        ruleFragment({
          id: 'app-router',
          name: 'App Router',
          category: 'framework',
          scope: 'glob',
          order: 30,
          description: GLOB_DESCRIPTION,
          globs: ['{{src}}app/**/*.ts', '{{src}}app/**/*.tsx'],
          body: '## Boundary\n\nServer Components by default.\n\nALWAYS keep client components at the leaves.\n',
        }),
        ruleFragment({
          id: 'zustand',
          name: 'Zustand',
          category: 'library',
          scope: 'auto',
          order: 40,
          description: 'Client state that the server does not own.',
          globs: ['{{src}}**/*.ts'],
          body: '## Boundary\n\nStores hold client-only state.\n\nALWAYS keep server data out of the store.\n',
        }),
        ruleFragment({
          id: 'review',
          name: 'Review',
          category: 'library',
          scope: 'manual',
          order: 50,
          description: 'Manual only when mentioned.',
          body: '## Boundary\n\nApply this only when mentioned.\n\nALWAYS wait for an explicit mention.\n',
        }),
      ],
      [
        workflowFragment({
          id: 'new-feature',
          name: 'New feature',
          order: 50,
          argumentHint: '<feature-name>',
          body: '## Purpose\n\nPlan the files, then implement them.\n\n## Steps\n\n1. Read `AGENTS.md`.\n',
        }),
      ],
    ),
  );
  const ops = copilotAdapter(ctx);

  it('snapshots the pointer block, each scope, and one workflow', async () => {
    expect(ops.map((op) => op.path)).toEqual([
      '.github/copilot-instructions.md',
      '.github/instructions/agentinit-app-router.instructions.md',
      '.github/instructions/agentinit-zustand.instructions.md',
      '.github/skills/agentinit-review/SKILL.md',
      '.github/skills/new-feature/SKILL.md',
    ]);
    expect(ops.map((op) => ({ kind: op.kind, target: op.target, blockId: op.blockId }))).toEqual([
      { kind: 'managed-block', target: 'copilot', blockId: 'copilot' },
      { kind: 'file', target: 'copilot', blockId: undefined },
      { kind: 'file', target: 'copilot', blockId: undefined },
      { kind: 'file', target: 'copilot', blockId: undefined },
      { kind: 'file', target: 'copilot', blockId: undefined },
    ]);

    const pointer = content(ops, '.github/copilot-instructions.md');
    const glob = content(ops, '.github/instructions/agentinit-app-router.instructions.md');
    const auto = content(ops, '.github/instructions/agentinit-zustand.instructions.md');
    const manual = content(ops, '.github/skills/agentinit-review/SKILL.md');
    const workflow = content(ops, '.github/skills/new-feature/SKILL.md');
    for (const text of [pointer, glob, auto, manual, workflow]) {
      expect(text.endsWith('\n')).toBe(true);
      expect(text.endsWith('\n\n')).toBe(false);
      expect(text).not.toContain('\r');
      expect(text).not.toContain('ALWAYS_RULE');
      expect(text).not.toContain('agentinit:begin');
    }
    expect(pointer).toContain('AGENTS.md');
    expect(pointer).toContain('.github/instructions/');
    expect(manual).not.toContain('applyTo');
    expect(manual).not.toContain('argument-hint');
    expect(workflow).not.toContain('agent:');
    expect(workflow).not.toContain('mode:');

    await expect(pointer).toMatchFileSnapshot('../__snapshots__/targets/copilot-instructions.md');
    await expect(glob).toMatchFileSnapshot('../__snapshots__/targets/copilot-glob.instructions.md');
    await expect(auto).toMatchFileSnapshot('../__snapshots__/targets/copilot-auto.instructions.md');
    await expect(manual).toMatchFileSnapshot('../__snapshots__/targets/copilot-manual-skill.md');
    await expect(workflow).toMatchFileSnapshot('../__snapshots__/targets/copilot-workflow-skill.md');
  });

  it('serializes applyTo as one quoted comma-separated string that round-trips through yaml.parse', () => {
    const text = content(ops, '.github/instructions/agentinit-app-router.instructions.md');
    expect(text).toContain('applyTo: "src/app/**/*.ts,src/app/**/*.tsx"\n');
    expect(text).not.toMatch(/applyTo:\s*\[/u);
    expect(text).not.toMatch(/applyTo:\s*"[^"]+"\s*,/u);
    expect(parseYaml(frontmatter(text))).toEqual({
      description: GLOB_DESCRIPTION,
      applyTo: 'src/app/**/*.ts,src/app/**/*.tsx',
    });
    expect(parseYaml(frontmatter(content(ops, '.github/instructions/agentinit-zustand.instructions.md')))).toEqual({
      description: 'Client state that the server does not own.',
      applyTo: 'src/**/*.ts',
    });
    expect(parseYaml(frontmatter(content(ops, '.github/skills/agentinit-review/SKILL.md')))).toEqual({
      name: 'agentinit-review',
      description: 'Manual only when mentioned.',
      'disable-model-invocation': true,
    });
    expect(parseYaml(frontmatter(content(ops, '.github/skills/new-feature/SKILL.md')))).toEqual({
      name: 'new-feature',
      description: 'A workflow.',
      'argument-hint': '<feature-name>',
      'disable-model-invocation': true,
    });
  });

  it.each([
    {
      behavior: 'quotes an applyTo list that starts with *',
      srcDir: 'src' as const,
      globs: ['**/*.test.tsx', '*.test.ts'],
      line: 'applyTo: "**/*.test.tsx,*.test.ts"',
      parsed: '**/*.test.tsx,*.test.ts',
    },
    {
      behavior: 'quotes applyTo patterns that start with * when srcDir is empty',
      srcDir: '' as const,
      globs: ['{{src}}**/*.tsx', '{{src}}**/*.css'],
      line: 'applyTo: "**/*.tsx,**/*.css"',
      parsed: '**/*.tsx,**/*.css',
    },
  ])('$behavior and round-trips through yaml.parse', ({ srcDir, globs, line, parsed }) => {
    const text = instruction('glob', globs, srcDir);
    expect(text).toContain(`${line}\n`);
    expect(text).not.toMatch(/applyTo:\s*\[/u);
    expect(parseYaml(frontmatter(text))).toEqual({ description: 'File scoped rule.', applyTo: parsed });
  });

  it('omits a glob instruction when the rendered glob list is empty', () => {
    const empty = copilotAdapter(
      renderTargetContext(
        profile(),
        resolved([
          layeredFragment(),
          ruleFragment({
            id: 'app-router',
            name: 'App Router',
            category: 'framework',
            scope: 'glob',
            order: 30,
            globs: ['{{scripts.missing}}/**/*.ts'],
            body: 'GLOB_RULE',
          }),
        ]),
      ),
    );
    expect(empty.map((op) => op.path)).toEqual(['.github/copilot-instructions.md']);
    expect(content(empty, '.github/copilot-instructions.md')).not.toContain('GLOB_RULE');
  });

  it('writes description only when an auto rule renders no globs', () => {
    const text = content(
      copilotAdapter(
        renderTargetContext(
          profile(),
          resolved([
            layeredFragment(),
            ruleFragment({
              id: 'zustand',
              name: 'Zustand',
              category: 'library',
              scope: 'auto',
              order: 40,
              description: 'Client state that the server does not own.',
              globs: ['{{scripts.missing}}/**/*.ts'],
              body: 'AUTO_RULE',
            }),
          ]),
        ),
      ),
      '.github/instructions/agentinit-zustand.instructions.md',
    );
    expect(text).toContain('AUTO_RULE');
    expect(text).not.toMatch(/^applyTo:/mu);
    expect(parseYaml(frontmatter(text))).toEqual({
      description: 'Client state that the server does not own.',
    });
  });

  it('rejects a rendered glob that contains a comma', () => {
    const run = (): string => instruction('glob', ['src/a,b.ts']);
    expect(run).toThrow(AgentInitError);
    expect(run).toThrow(
      'Glob "src/a,b.ts" contains a comma. Copilot applyTo joins patterns with commas, so one pattern cannot contain a comma.',
    );
  });

  it('rejects a workflow skill path that matches a manual skill', () => {
    const run = (): FileOp[] =>
      copilotAdapter(
        renderTargetContext(
          profile(),
          resolved(
            [
              layeredFragment(),
              ruleFragment({
                id: 'review',
                name: 'Review',
                category: 'library',
                scope: 'manual',
                order: 40,
                body: 'MANUAL_RULE',
              }),
            ],
            [workflowFragment({ id: 'agentinit-review', name: 'Review', order: 50, body: 'WORKFLOW' })],
          ),
        ),
      );
    expect(run).toThrow(AgentInitError);
    expect(run).toThrow(
      'Workflow "agentinit-review" and manual fragment "review" both write ".github/skills/agentinit-review/SKILL.md". Rename one of them so the Copilot skill paths differ.',
    );
  });

  it('writes a workflow whose id starts with agentinit- when that skill path is free', () => {
    const ops = copilotAdapter(
      renderTargetContext(
        profile(),
        resolved(
          [layeredFragment()],
          [workflowFragment({ id: 'agentinit-customize', name: 'Customize', order: 50, body: 'WORKFLOW' })],
        ),
      ),
    );
    expect(ops.map((op) => op.path)).toContain('.github/skills/agentinit-customize/SKILL.md');
  });

  it('rejects a Copilot skill name longer than 64 characters', () => {
    const id = `a${'b'.repeat(64)}`;
    const run = (): FileOp[] =>
      copilotAdapter(
        renderTargetContext(
          profile(),
          resolved(
            [layeredFragment()],
            [workflowFragment({ id, name: 'Too long', order: 50, body: 'WORKFLOW' })],
          ),
        ),
      );
    expect(run).toThrow(AgentInitError);
    expect(run).toThrow(
      `Copilot skill name "${id}" is 65 characters. Copilot skill names must stay within 64 characters.`,
    );
  });

  it.each([
    {
      behavior: 'quotes a colon in an instruction description',
      description: 'Apply to App Router: keep server components.',
      line: 'description: "Apply to App Router: keep server components."',
    },
    {
      behavior: 'quotes a hash in an instruction description',
      description: 'Keep # comments in examples.',
      line: 'description: "Keep # comments in examples."',
    },
    {
      behavior: 'quotes a numeric instruction description',
      description: '15',
      line: 'description: "15"',
    },
  ])('$behavior and round-trips through yaml.parse', ({ description, line }) => {
    const text = content(
      copilotAdapter(
        renderTargetContext(
          profile(),
          resolved([
            layeredFragment(),
            ruleFragment({
              id: 'zustand',
              name: 'Zustand',
              category: 'library',
              scope: 'auto',
              order: 40,
              description,
              globs: ['{{src}}**/*.ts'],
              body: 'RULE',
            }),
          ]),
        ),
      ),
      '.github/instructions/agentinit-zustand.instructions.md',
    );
    expect(text).toContain(`${line}\n`);
    expect(text).toContain('applyTo: "src/**/*.ts"\n');
    expect(parseYaml(frontmatter(text))).toEqual({ description, applyTo: 'src/**/*.ts' });
  });

  it.each([
    {
      behavior: 'quotes an argument hint that starts with [',
      argumentHint: '[path]',
      line: 'argument-hint: "[path]"',
    },
    {
      behavior: 'quotes an argument hint that contains a colon',
      argumentHint: '<target>: <goal>',
      line: 'argument-hint: "<target>: <goal>"',
    },
  ])('$behavior and round-trips through yaml.parse', ({ argumentHint, line }) => {
    const text = content(
      copilotAdapter(
        renderTargetContext(
          profile(),
          resolved(
            [layeredFragment()],
            [workflowFragment({ id: 'review-arch', name: 'Review arch', order: 50, argumentHint, body: 'STEPS' })],
          ),
        ),
      ),
      '.github/skills/review-arch/SKILL.md',
    );
    expect(text).toContain(`${line}\n`);
    expect(text).not.toMatch(/^agent:/mu);
    expect(text).not.toMatch(/^mode:/mu);
    expect(parseYaml(frontmatter(text))).toEqual({
      name: 'review-arch',
      description: 'A workflow.',
      'argument-hint': argumentHint,
      'disable-model-invocation': true,
    });
  });

  it('omits argument-hint when the workflow has none', () => {
    const text = content(
      copilotAdapter(
        renderTargetContext(
          profile(),
          resolved(
            [layeredFragment()],
            [workflowFragment({ id: 'review-arch', name: 'Review arch', order: 50, body: 'STEPS' })],
          ),
        ),
      ),
      '.github/skills/review-arch/SKILL.md',
    );
    expect(text).not.toMatch(/^argument-hint:/mu);
    expect(parseYaml(frontmatter(text))).toEqual({
      name: 'review-arch',
      description: 'A workflow.',
      'disable-model-invocation': true,
    });
  });

  it('writes no Copilot file that copies always-on fragment text', () => {
    const onlyAlways = copilotAdapter(
      renderTargetContext(
        profile(),
        resolved([
          layeredFragment(),
          ruleFragment({
            id: 'typescript-strict',
            name: 'TypeScript strict',
            category: 'language',
            scope: 'always',
            order: 20,
            body: 'ALWAYS_RULE',
          }),
        ]),
      ),
    );
    expect(onlyAlways.map((op) => op.path)).toEqual(['.github/copilot-instructions.md']);
    expect(content(onlyAlways, '.github/copilot-instructions.md')).toBe(
      'Follow `AGENTS.md` at the repository root.\n\nScoped rules are in `.github/instructions/`.\n',
    );
  });

  it('inlines the always-on core when copilotInline is on', async () => {
    const base = renderTargetContext(
      profile({
        conventions: {
          pathAliases: ['@/*'],
          importStyle: 'alias',
          testLocation: 'colocated',
          lintFormatTools: [
            { id: 'eslint', configPath: 'eslint.config.js' },
            { id: 'prettier', configPath: '.prettierrc' },
          ],
        },
      }),
      resolved([
        layeredFragment(),
        ruleFragment({
          id: 'typescript-strict',
          name: 'TypeScript strict',
          category: 'language',
          scope: 'always',
          order: 20,
          body: 'ALWAYS_RULE',
          description: 'Strict TypeScript for application and test code.',
        }),
      ]),
    );
    const inline = copilotAdapter({ ...base, copilotInline: true });
    const text = content(inline, '.github/copilot-instructions.md');
    expect(text).toContain('Copied from `AGENTS.md`');
    expect(text).toContain('ALWAYS_RULE');
    expect(text).toContain('## Project conventions');
    expect(text).toContain('- [Project conventions](#project-conventions)');
    expect(text).toContain('## Architecture');
    expect(text).toContain('[ARCHITECTURE.md](../ARCHITECTURE.md)');
    expect(text).toContain('## TypeScript strict');
    expect(text).not.toContain('Follow `AGENTS.md` at the repository root.');
    expect(text).not.toContain('project-domain');
    const commands = text.indexOf('## Project commands');
    const conventions = text.indexOf('## Project conventions');
    const architecture = text.indexOf('## Architecture');
    expect(commands).toBeGreaterThan(-1);
    expect(conventions).toBeGreaterThan(commands);
    expect(architecture).toBeGreaterThan(conventions);
    await expect(text).toMatchFileSnapshot('../__snapshots__/targets/copilot-instructions-inline.md');
  });

  it('restores the pointer when copilotInline is off', () => {
    const base = renderTargetContext(profile(), resolved([layeredFragment()]));
    expect(content(copilotAdapter({ ...base, copilotInline: false }), '.github/copilot-instructions.md')).toBe(
      'Follow `AGENTS.md` at the repository root.\n\nScoped rules are in `.github/instructions/`.\n',
    );
  });

  it('adds copilot files only when copilot is selected', () => {
    const selection = resolved(
      [
        layeredFragment(),
        ruleFragment({
          id: 'app-router',
          name: 'App Router',
          category: 'framework',
          scope: 'glob',
          order: 30,
          globs: ['{{src}}**/*.ts'],
          body: 'GLOB_RULE',
        }),
        ruleFragment({
          id: 'review',
          name: 'Review',
          category: 'library',
          scope: 'manual',
          order: 40,
          body: 'MANUAL_RULE',
        }),
      ],
      [
        workflowFragment({
          id: 'new-feature',
          name: 'New feature',
          order: 50,
          argumentHint: '<feature-name>',
          body: 'WORKFLOW',
        }),
      ],
    );
    expect(buildPlan(profile({ agents: ['copilot'] }), selection).ops.map((op) => op.path)).toEqual([
      '.github/copilot-instructions.md',
      '.github/instructions/agentinit-app-router.instructions.md',
      '.github/skills/agentinit-review/SKILL.md',
      '.github/skills/new-feature/SKILL.md',
      'AGENTS.md',
      'ARCHITECTURE.md',
    ]);
    expect(buildPlan(profile({ agents: ['cursor'] }), selection).ops.map((op) => op.path)).toEqual([
      '.cursor/rules/agentinit-app-router.mdc',
      '.cursor/rules/agentinit-review.mdc',
      '.cursor/skills/new-feature/SKILL.md',
      'AGENTS.md',
      'ARCHITECTURE.md',
    ]);
  });

  it('still writes Copilot workflow skills when Claude Code is also selected', () => {
    const selection = resolved(
      [layeredFragment()],
      [workflowFragment({ id: 'new-feature', name: 'New feature', order: 50, body: 'WORKFLOW' })],
    );
    expect(buildPlan(profile({ agents: ['copilot', 'claude'] }), selection).ops.map((op) => op.path)).toEqual(
      expect.arrayContaining([
        '.github/skills/new-feature/SKILL.md',
        '.claude/skills/new-feature/SKILL.md',
      ]),
    );
  });

  it('writes no Copilot workflow skills when workflows are omitted, and still writes manuals', () => {
    const selection = resolved(
      [
        layeredFragment(),
        ruleFragment({
          id: 'review',
          name: 'Review',
          category: 'library',
          scope: 'manual',
          order: 40,
          body: 'MANUAL_RULE',
        }),
      ],
      [workflowFragment({ id: 'new-feature', name: 'New feature', order: 50, body: 'WORKFLOW' })],
    );
    const paths = buildPlan(profile({ agents: ['copilot'] }), selection, {
      includeWorkflows: false,
    }).ops.map((op) => op.path);
    expect(paths).toContain('.github/skills/agentinit-review/SKILL.md');
    expect(paths).not.toContain('.github/skills/new-feature/SKILL.md');
    expect(paths.some((file) => file.startsWith('.github/prompts/'))).toBe(false);
  });
});

import { parse as parseYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import { AgentInitError } from '../../src/errors.js';
import { buildPlan } from '../../src/plan/build-plan.js';
import { renderTargetContext } from '../../src/plan/render.js';
import { loadRegistry } from '../../src/registry/load.js';
import { antigravityAdapter } from '../../src/targets/antigravity.js';
import type { AgentTarget, FileOp } from '../../src/types.js';
import { layeredFragment, profile, resolved, ruleFragment, workflowFragment } from '../plan/helpers.js';

const RULE_BYTE_LIMIT = 24_000;
const KNOWN_TRIGGERS = ['always_on', 'model_decision', 'glob', 'manual'];

function content(ops: readonly FileOp[], path: string): string {
  const found = ops.find((op) => op.path === path);
  if (found === undefined) throw new Error(`missing ${path}`);
  return found.content;
}

function frontmatter(text: string): string {
  const match = /^---\n([\s\S]*?)\n---\n/u.exec(text);
  const body = match?.[1];
  if (body === undefined) throw new Error('missing frontmatter');
  return body;
}

function globRule(globs: readonly string[], srcDir: '' | 'src' = 'src', body = 'RULE'): FileOp[] {
  return antigravityAdapter(
    renderTargetContext(
      profile({ srcDir }),
      resolved([
        layeredFragment(),
        ruleFragment({
          id: 'app-router',
          name: 'App Router',
          category: 'framework',
          scope: 'glob',
          order: 30,
          description: 'File scoped rule.',
          globs: [...globs],
          body,
        }),
      ]),
    ),
  );
}

function autoRule(description: string, body = 'RULE'): FileOp[] {
  return antigravityAdapter(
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
          body,
        }),
      ]),
    ),
  );
}

describe('antigravityAdapter', () => {
  const ctx = renderTargetContext(
    profile({ agents: ['antigravity'] }),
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
          description: 'React Server Components by default.',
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
          body: '## Boundary\n\nApply this only when invoked.\n\nALWAYS wait for an explicit request.\n',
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
  const ops = antigravityAdapter(ctx);

  it('writes a glob rule, a model_decision rule, a manual skill, and a workflow skill, and nothing for always', async () => {
    expect(ops.map((op) => op.path)).toEqual([
      '.agents/rules/agentinit-app-router.md',
      '.agents/rules/agentinit-zustand.md',
      '.agents/skills/agentinit-review/SKILL.md',
      '.agents/skills/new-feature/SKILL.md',
    ]);
    expect(new Set(ops.map((op) => `${op.kind}:${op.target}:${String(op.blockId)}`))).toEqual(
      new Set(['file:antigravity:undefined']),
    );

    const glob = content(ops, '.agents/rules/agentinit-app-router.md');
    const auto = content(ops, '.agents/rules/agentinit-zustand.md');
    const manual = content(ops, '.agents/skills/agentinit-review/SKILL.md');
    const workflow = content(ops, '.agents/skills/new-feature/SKILL.md');
    for (const text of [glob, auto, manual, workflow]) {
      expect(text.endsWith('\n')).toBe(true);
      expect(text.endsWith('\n\n')).toBe(false);
      expect(text).not.toContain('\r');
      expect(text).not.toContain('ALWAYS_RULE');
    }
    expect(glob).not.toContain('description');
    expect(auto).not.toContain('globs');
    expect(manual).toContain('ALWAYS wait for an explicit request.');

    await expect(glob).toMatchFileSnapshot('../__snapshots__/targets/antigravity-glob.md');
    await expect(auto).toMatchFileSnapshot('../__snapshots__/targets/antigravity-auto.md');
    await expect(manual).toMatchFileSnapshot('../__snapshots__/targets/antigravity-manual-skill.md');
    await expect(workflow).toMatchFileSnapshot('../__snapshots__/targets/antigravity-workflow-skill.md');
  });

  it('gives skills slash-only frontmatter and starts workflow descriptions with a user-only request', () => {
    expect(parseYaml(frontmatter(content(ops, '.agents/skills/new-feature/SKILL.md')))).toEqual({
      name: 'new-feature',
      description: 'Run only when the user asks. A workflow.',
      'argument-hint': '<feature-name>',
      'disable-model-invocation': true,
      triggers: ['user'],
    });
    expect(parseYaml(frontmatter(content(ops, '.agents/skills/agentinit-review/SKILL.md')))).toEqual({
      name: 'agentinit-review',
      description: 'Manual only when mentioned.',
      'disable-model-invocation': true,
      triggers: ['user'],
    });
  });

  it('rejects a workflow whose skill path matches a manual skill', () => {
    const run = (): FileOp[] =>
      antigravityAdapter(
        renderTargetContext(
          profile(),
          resolved(
            [
              layeredFragment(),
              ruleFragment({ id: 'forms', name: 'Forms', category: 'library', scope: 'manual', order: 40, body: 'RULE' }),
            ],
            [workflowFragment({ id: 'agentinit-forms', name: 'Forms workflow', order: 50, body: 'WORKFLOW' })],
          ),
        ),
      );
    expect(run).toThrow(AgentInitError);
    expect(run).toThrow(
      'Workflow "agentinit-forms" and manual fragment "forms" both write ".agents/skills/agentinit-forms/SKILL.md".',
    );
  });

  it('serializes globs as one comma-separated string relative to the repository root', () => {
    const text = content(ops, '.agents/rules/agentinit-app-router.md');
    expect(text).toContain('globs: src/app/**/*.ts,src/app/**/*.tsx\n');
    expect(parseYaml(frontmatter(text))).toEqual({
      trigger: 'glob',
      globs: 'src/app/**/*.ts,src/app/**/*.tsx',
    });
    expect(parseYaml(frontmatter(content(ops, '.agents/rules/agentinit-zustand.md')))).toEqual({
      trigger: 'model_decision',
      description: 'Client state that the server does not own.',
    });
  });

  it.each([
    {
      behavior: 'quotes a glob list that starts with *',
      srcDir: 'src' as const,
      globs: ['**/*.test.tsx', '*.test.ts'],
      line: 'globs: "**/*.test.tsx,*.test.ts"',
      parsed: '**/*.test.tsx,*.test.ts',
    },
    {
      behavior: 'quotes globs that start with * when srcDir is empty',
      srcDir: '' as const,
      globs: ['{{src}}**/*.tsx', '{{src}}**/*.css'],
      line: 'globs: "**/*.tsx,**/*.css"',
      parsed: '**/*.tsx,**/*.css',
    },
  ])('$behavior and round-trips through yaml.parse', ({ srcDir, globs, line, parsed }) => {
    const text = content(globRule(globs, srcDir), '.agents/rules/agentinit-app-router.md');
    expect(text).toContain(`${line}\n`);
    expect(parseYaml(frontmatter(text))).toEqual({ trigger: 'glob', globs: parsed });
  });

  it.each([
    {
      behavior: 'quotes a colon',
      description: 'Apply to App Router: keep server components.',
      line: 'description: "Apply to App Router: keep server components."',
    },
    {
      behavior: 'quotes a hash',
      description: 'Keep # comments in examples.',
      line: 'description: "Keep # comments in examples."',
    },
    {
      behavior: 'quotes a leading asterisk',
      description: '*Stores* hold client state.',
      line: 'description: "*Stores* hold client state."',
    },
    {
      behavior: 'quotes a number',
      description: '15',
      line: 'description: "15"',
    },
  ])('$behavior in a description and round-trips through yaml.parse', ({ description, line }) => {
    const text = content(autoRule(description), '.agents/rules/agentinit-zustand.md');
    expect(text).toContain(`${line}\n`);
    expect(parseYaml(frontmatter(text))).toEqual({ trigger: 'model_decision', description });
  });

  it('omits a glob rule when the rendered glob list is empty', () => {
    expect(globRule(['{{scripts.missing}}/**/*.ts'])).toEqual([]);
  });

  it('rejects a rule file that reaches 24000 bytes and names the fragment', () => {
    const sample = content(globRule(['{{src}}**/*.ts'], 'src', 'x'), '.agents/rules/agentinit-app-router.md');
    const overhead = sample.length - 1;
    const atLimit = (): FileOp[] =>
      globRule(['{{src}}**/*.ts'], 'src', 'x'.repeat(RULE_BYTE_LIMIT - overhead));
    const belowLimit = globRule(['{{src}}**/*.ts'], 'src', 'x'.repeat(RULE_BYTE_LIMIT - overhead - 1));

    expect(atLimit).toThrow(AgentInitError);
    expect(atLimit).toThrow(
      `Antigravity rule for fragment "app-router" is ${String(RULE_BYTE_LIMIT)} bytes. Antigravity rule files must stay below ${String(RULE_BYTE_LIMIT)} bytes.`,
    );
    expect(content(belowLimit, '.agents/rules/agentinit-app-router.md')).toHaveLength(RULE_BYTE_LIMIT - 1);
  });

  it('counts UTF-8 bytes, not characters, for the size limit', () => {
    const ascii = content(autoRule('Client state.', 'e'.repeat(RULE_BYTE_LIMIT / 2)), '.agents/rules/agentinit-zustand.md');
    expect(ascii.length).toBeLessThan(RULE_BYTE_LIMIT);
    // Same length in characters, but each "é" is two UTF-8 bytes.
    const run = (): FileOp[] => autoRule('Client state.', 'é'.repeat(RULE_BYTE_LIMIT / 2));
    expect(run).toThrow(/Antigravity rule for fragment "zustand" is \d+ bytes/u);
  });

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
    ],
    [workflowFragment({ id: 'new-feature', name: 'New feature', order: 50, body: 'WORKFLOW' })],
  );
  const skillPaths = (agents: AgentTarget[], includeWorkflows = true): string[] =>
    buildPlan(profile({ agents }), selection, { includeWorkflows })
      .ops.map((op) => op.path)
      .filter((path) => path.endsWith('/SKILL.md'));

  it('adds .agents files only when antigravity is selected', () => {
    expect(buildPlan(profile({ agents: ['antigravity'] }), selection).ops.map((op) => op.path)).toEqual([
      '.agents/rules/agentinit-app-router.md',
      '.agents/skills/new-feature/SKILL.md',
      'AGENTS.md',
      'ARCHITECTURE.md',
    ]);
    expect(
      buildPlan(profile({ agents: ['cursor'] }), selection).ops.some((op) => op.path.startsWith('.agents/')),
    ).toBe(false);
  });

  it('writes no workflow skills when workflows are off', () => {
    expect(skillPaths(['antigravity'], false)).toEqual([]);
  });

  it.each<{ behavior: string; agents: AgentTarget[]; skills: string[] }>([
    {
      behavior: 'Windsurf skips .devin/skills, which Devin Local reads from .agents/skills',
      agents: ['windsurf', 'antigravity'],
      skills: ['.agents/skills/new-feature/SKILL.md'],
    },
    {
      behavior: 'Cursor skips .cursor/skills, which Cursor reads from .agents/skills',
      agents: ['cursor', 'antigravity'],
      skills: ['.agents/skills/new-feature/SKILL.md'],
    },
    {
      behavior: 'Claude Code keeps .claude/skills, the only folder it reads',
      agents: ['claude', 'antigravity'],
      skills: ['.agents/skills/new-feature/SKILL.md', '.claude/skills/new-feature/SKILL.md'],
    },
    {
      behavior: 'Copilot keeps .github/skills, the only folder VS Code documents',
      agents: ['copilot', 'antigravity'],
      skills: ['.agents/skills/new-feature/SKILL.md', '.github/skills/new-feature/SKILL.md'],
    },
    {
      behavior: 'every agent writes one copy per native folder',
      agents: ['cursor', 'claude', 'windsurf', 'copilot', 'antigravity'],
      skills: [
        '.agents/skills/new-feature/SKILL.md',
        '.claude/skills/new-feature/SKILL.md',
        '.github/skills/new-feature/SKILL.md',
      ],
    },
  ])('with Antigravity selected, $behavior', ({ agents, skills }) => {
    expect(skillPaths(agents)).toEqual(skills);
  });

  it('gives every rule from the bundled registry frontmatter with a known trigger', async () => {
    const registry = await loadRegistry();
    const rules = registry.fragments.filter((fragment) => fragment.meta.category !== 'workflow');
    const plan = buildPlan(
      profile({
        agents: ['antigravity'],
        frameworks: rules.filter((fragment) => fragment.meta.category === 'framework').map((f) => f.meta.id),
        libraries: rules.filter((fragment) => fragment.meta.category === 'library').map((f) => f.meta.id),
      }),
      resolved(rules),
    );
    const ruleOps = plan.ops.filter((op) => op.target === 'antigravity' && op.path.startsWith('.agents/rules/'));
    expect(ruleOps.length).toBeGreaterThan(0);
    for (const op of ruleOps) {
      expect(op.path, op.path).toMatch(/^\.agents\/rules\/agentinit-[a-z0-9-]+\.md$/u);
      const meta: unknown = parseYaml(frontmatter(op.content));
      if (typeof meta !== 'object' || meta === null) throw new Error(`${op.path}: frontmatter is not a mapping`);
      const trigger = 'trigger' in meta ? meta.trigger : undefined;
      expect(KNOWN_TRIGGERS, op.path).toContain(trigger);
      if (trigger === 'model_decision') expect('description' in meta && meta.description, op.path).toBeTypeOf('string');
      if (trigger === 'glob') expect('globs' in meta && meta.globs, op.path).toBeTypeOf('string');
    }
  });
});

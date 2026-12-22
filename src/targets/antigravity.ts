import { AgentInitError } from '../errors.js';
import { agentRuleBody } from '../plan/render.js';
import type { RenderedFragment, RenderedWorkflow, TargetAdapter } from '../plan/types.js';
import type { FileOp } from '../types.js';
import { document, frontmatter, yamlScalar } from './frontmatter.js';

/** PRD §4.4. Antigravity truncates a rule file this large without warning. */
const RULE_BYTE_LIMIT = 24_000;

/** Antigravity has no user-only skill option, so the description asks the model. */
const USER_ONLY_PREFIX = 'Run only when the user asks.';

const encoder = new TextEncoder();

/**
 * Antigravity reads root `AGENTS.md` as always-on, so `always` fragments
 * produce no files (PRD §5.1, §5.3). Scoped rules use Windsurf-style `trigger`
 * frontmatter; a file without a known trigger is silently discarded, so every
 * file carries one. `globs` is one comma-separated scalar, anchored at the
 * repository root like the fragment declares it. Manual fragments and
 * workflows are skills under `.agents/skills/`, because the Antigravity CLI
 * cannot mention rules. Antigravity ignores `disable-model-invocation` and
 * `triggers`, but Cursor, Copilot, and Devin Local read this folder and honor
 * them. A workflow that would take a manual skill's path is a plan error.
 */
export const antigravityAdapter: TargetAdapter = (ctx) => {
  assertDistinctSkillPaths(ctx.fragments.manual, ctx.workflows);
  const ops: FileOp[] = [];
  for (const fragment of ctx.fragments.glob) {
    const op = globRule(fragment);
    if (op !== undefined) ops.push(op);
  }
  for (const fragment of ctx.fragments.auto) ops.push(autoRule(fragment));
  for (const fragment of ctx.fragments.manual) ops.push(manualSkillOp(fragment));
  for (const workflow of ctx.workflows) ops.push(workflowSkillOp(workflow));
  return ops;
};

/** A glob trigger with no patterns never matches, so the file is omitted. */
function globRule(fragment: RenderedFragment): FileOp | undefined {
  const globs = fragment.globs.filter((glob) => glob.length > 0);
  if (globs.length === 0) return undefined;
  return ruleFile(fragment, ['trigger: glob', `globs: ${yamlScalar(globs.join(','))}`]);
}

function autoRule(fragment: RenderedFragment): FileOp {
  return ruleFile(fragment, ['trigger: model_decision', `description: ${yamlScalar(fragment.description)}`]);
}

function ruleFile(fragment: RenderedFragment, lines: readonly string[]): FileOp {
  const content = document(frontmatter(lines), agentRuleBody(fragment));
  const bytes = encoder.encode(content).length;
  if (bytes >= RULE_BYTE_LIMIT) {
    throw new AgentInitError(
      `Antigravity rule for fragment "${fragment.id}" is ${String(bytes)} bytes. ` +
        `Antigravity rule files must stay below ${String(RULE_BYTE_LIMIT)} bytes.`,
    );
  }
  return fileOp(`.agents/rules/agentinit-${fragment.id}.md`, content);
}

/**
 * Manual skills and workflows share `.agents/skills/`, and the folder name is
 * the slash command. `agentinit-<id>` is reserved for the manual fragment
 * `<id>` only when that fragment is in the plan.
 */
function assertDistinctSkillPaths(
  manuals: readonly RenderedFragment[],
  workflows: readonly RenderedWorkflow[],
): void {
  const manualIds = new Map(manuals.map((fragment) => [skillPath(manualSkillName(fragment.id)), fragment.id]));
  for (const workflow of workflows) {
    const path = skillPath(workflow.id);
    const manualId = manualIds.get(path);
    if (manualId !== undefined) {
      throw new AgentInitError(
        `Workflow "${workflow.id}" and manual fragment "${manualId}" both write "${path}". ` +
          'Rename one of them so the Antigravity skill paths differ.',
      );
    }
  }
}

function manualSkillName(id: string): string {
  return `agentinit-${id}`;
}

function skillPath(name: string): string {
  return `.agents/skills/${name}/SKILL.md`;
}

function manualSkillOp(fragment: RenderedFragment): FileOp {
  const name = manualSkillName(fragment.id);
  const lines = [`name: ${yamlScalar(name)}`, `description: ${yamlScalar(fragment.description)}`, ...slashOnlyFrontmatter()];
  return fileOp(skillPath(name), document(frontmatter(lines), agentRuleBody(fragment)));
}

function workflowSkillOp(workflow: RenderedWorkflow): FileOp {
  const description = `${USER_ONLY_PREFIX} ${workflow.description}`;
  const lines = [`name: ${yamlScalar(workflow.id)}`, `description: ${yamlScalar(description)}`];
  if (workflow.argumentHint !== undefined) {
    lines.push(`argument-hint: ${yamlScalar(workflow.argumentHint)}`);
  }
  lines.push(...slashOnlyFrontmatter());
  return fileOp(skillPath(workflow.id), document(frontmatter(lines), workflow.body));
}

/** Cursor and Copilot read `disable-model-invocation`; Devin Local reads `triggers`. */
function slashOnlyFrontmatter(): readonly string[] {
  return ['disable-model-invocation: true', 'triggers:', '  - user'];
}

function fileOp(path: string, content: string): FileOp {
  return { path, kind: 'file', content, target: 'antigravity' };
}

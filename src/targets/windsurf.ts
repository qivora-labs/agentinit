import { AgentInitError } from '../errors.js';
import { agentRuleBody } from '../plan/render.js';
import type { RenderedFragment, RenderedWorkflow, TargetAdapter } from '../plan/types.js';
import type { FileOp } from '../types.js';
import { document, frontmatter, yamlScalar } from './frontmatter.js';

/** PRD §4.4. A file of this length is already over the budget. */
const RULE_CHAR_LIMIT = 12_000;

/**
 * Windsurf reads root `AGENTS.md` as always-on, so `always` fragments produce
 * no files (PRD §5.1, §5.3). Scoped rules use `trigger` frontmatter.
 * `globs` is one comma-separated scalar, never a YAML list. A value YAML
 * would misread (a leading asterisk is an alias) is one double-quoted
 * string. A path-prefixed list such as the PRD §5.4 example stays unquoted.
 * A description that contains `:` or `#` is double-quoted so the frontmatter
 * stays valid YAML. A generated rule file of 12,000 characters or more is a
 * plan error. Workflows are skills under `.devin/skills/` (Devin Local).
 * When Claude Code or Antigravity is also selected, Devin Local loads the
 * same skills from `.claude/skills/` or `.agents/skills/`, so this adapter
 * emits no workflow files in that case (PRD §5.2). Those skills also carry
 * `triggers: [user]`. Slash-only
 * invocation uses both `disable-model-invocation` (Cloud) and
 * `triggers: [user]` (Devin Local / CLI).
 */
export const windsurfAdapter: TargetAdapter = (ctx) => {
  const ops: FileOp[] = [];
  for (const fragment of ctx.fragments.glob) {
    const op = globRule(fragment);
    if (op !== undefined) ops.push(op);
  }
  for (const fragment of ctx.fragments.auto) ops.push(autoRule(fragment));
  for (const fragment of ctx.fragments.manual) ops.push(manualRule(fragment));
  if (!ctx.profile.agents.includes('claude') && !ctx.profile.agents.includes('antigravity')) {
    for (const workflow of ctx.workflows) ops.push(workflowSkillOp(workflow));
  }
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

function manualRule(fragment: RenderedFragment): FileOp {
  return ruleFile(fragment, ['trigger: manual']);
}

function workflowSkillOp(workflow: RenderedWorkflow): FileOp {
  const lines = [`name: ${yamlScalar(workflow.id)}`, `description: ${yamlScalar(workflow.description)}`];
  if (workflow.argumentHint !== undefined) {
    lines.push(`argument-hint: ${yamlScalar(workflow.argumentHint)}`);
  }
  lines.push('disable-model-invocation: true');
  // Local/CLI skill docs name `triggers`; Cloud docs also honor this key.
  lines.push('triggers:', '  - user');
  return fileOp(`.devin/skills/${workflow.id}/SKILL.md`, document(frontmatter(lines), workflow.body));
}

function ruleFile(fragment: RenderedFragment, lines: readonly string[]): FileOp {
  const content = document(frontmatter(lines), agentRuleBody(fragment));
  if (content.length >= RULE_CHAR_LIMIT) {
    throw new AgentInitError(
      `Windsurf rule for fragment "${fragment.id}" is ${String(content.length)} characters. ` +
        `Windsurf rule files must stay below ${String(RULE_CHAR_LIMIT)} characters.`,
    );
  }
  return fileOp(`.windsurf/rules/agentinit-${fragment.id}.md`, content);
}

function fileOp(path: string, content: string): FileOp {
  return { path, kind: 'file', content, target: 'windsurf' };
}

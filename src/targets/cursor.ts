import { agentRuleBody } from '../plan/render.js';
import type { RenderedFragment, RenderedWorkflow, TargetAdapter } from '../plan/types.js';
import type { FileOp } from '../types.js';

type CursorRuleScope = 'glob' | 'auto' | 'manual';

/**
 * Cursor reads `AGENTS.md` itself, so `always` fragments produce no files
 * (PRD §5.1, §5.3). `globs` is one comma-separated scalar, never a YAML list
 * and never one quoted pattern per glob. A value YAML would misread (a
 * leading asterisk is an alias) is one double-quoted string. A path-prefixed
 * list such as the PRD §5.4 example stays unquoted.
 * A description that contains `:` or `#` is double-quoted so the frontmatter
 * stays valid YAML.
 * Workflows are skills under `.cursor/skills/` (Cursor 2.4+). When Claude Code
 * or Antigravity is also selected, Cursor loads the same skills from
 * `.claude/skills/` or `.agents/skills/`, so this adapter emits no workflow
 * files in that case (PRD §5.2).
 */
export const cursorAdapter: TargetAdapter = (ctx) => {
  const ops: FileOp[] = [];
  for (const fragment of ctx.fragments.glob) ops.push(ruleOp(fragment, 'glob'));
  for (const fragment of ctx.fragments.auto) ops.push(ruleOp(fragment, 'auto'));
  for (const fragment of ctx.fragments.manual) ops.push(ruleOp(fragment, 'manual'));
  if (!ctx.profile.agents.includes('claude') && !ctx.profile.agents.includes('antigravity')) {
    for (const workflow of ctx.workflows) ops.push(workflowSkillOp(workflow));
  }
  return ops;
};

function ruleOp(fragment: RenderedFragment, scope: CursorRuleScope): FileOp {
  const lines: string[] = [];
  if (scope !== 'manual') lines.push(`description: ${yamlScalar(fragment.description)}`);
  // An empty list is omitted: `globs:` with no value is not a pattern.
  // Quote the joined value only when it is not a plain YAML scalar.
  if (scope === 'glob' && fragment.globs.length > 0) {
    lines.push(`globs: ${yamlScalar(fragment.globs.join(','))}`);
  }
  lines.push('alwaysApply: false');
  return fileOp(`.cursor/rules/agentinit-${fragment.id}.mdc`, document(frontmatter(lines), agentRuleBody(fragment)));
}

function workflowSkillOp(workflow: RenderedWorkflow): FileOp {
  const lines = [`name: ${yamlScalar(workflow.id)}`, `description: ${yamlScalar(workflow.description)}`];
  // Cursor's Agent Skills docs omit `argument-hint`; keep it so Cursor-only
  // skills match Claude skill frontmatter (PRD §5.4). Unknown keys are ignored.
  if (workflow.argumentHint !== undefined) {
    lines.push(`argument-hint: ${yamlScalar(workflow.argumentHint)}`);
  }
  lines.push('disable-model-invocation: true');
  return fileOp(`.cursor/skills/${workflow.id}/SKILL.md`, document(frontmatter(lines), workflow.body));
}

function fileOp(path: string, content: string): FileOp {
  return { path, kind: 'file', content, target: 'cursor' };
}

function frontmatter(lines: readonly string[]): string {
  return ['---', ...lines, '---'].join('\n');
}

/** One trailing newline, LF, with a blank line between frontmatter and body. */
function document(...parts: readonly string[]): string {
  const body = parts
    .map((part) => part.replace(/\r\n/gu, '\n').replace(/\r/gu, '\n').trim())
    .filter((part) => part.length > 0)
    .join('\n\n');
  return `${body}\n`;
}

/**
 * Plain when YAML would keep the text. `:` and `#` are always quoted: a colon
 * opens a mapping and a hash starts a comment. A leading `*` is an alias.
 * Quotes, backslashes, and keywords are quoted so a later `yaml.parse` returns
 * the same string.
 */
function yamlScalar(value: string): string {
  if (isPlainScalar(value)) return value;
  return `"${escapeDoubleQuoted(value)}"`;
}

function isPlainScalar(value: string): boolean {
  if (value.length === 0 || value !== value.trim()) return false;
  if (/[:#\n\r\t"\\]/u.test(value)) return false;
  if (/^[&*!%@`|>{}[\],?'"-]/u.test(value)) return false;
  if (/^(?:true|false|null|yes|no|on|off|~|n|y)$/iu.test(value)) return false;
  if (/^[-+]?(?:\d+|\d*\.\d+)(?:[eE][-+]?\d+)?$/u.test(value)) return false;
  return true;
}

function escapeDoubleQuoted(value: string): string {
  let escaped = '';
  for (const char of value) {
    switch (char) {
      case '\\':
        escaped += '\\\\';
        break;
      case '"':
        escaped += '\\"';
        break;
      case '\n':
        escaped += '\\n';
        break;
      case '\r':
        escaped += '\\r';
        break;
      case '\t':
        escaped += '\\t';
        break;
      default:
        escaped += char;
        break;
    }
  }
  return escaped;
}

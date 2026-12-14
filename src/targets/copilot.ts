import { AgentInitError } from '../errors.js';
import { buildCoreSections, renderCopilotInlineDocument } from '../plan/core.js';
import { agentRuleBody } from '../plan/render.js';
import type { RenderedFragment, RenderedWorkflow, TargetAdapter, TargetContext } from '../plan/types.js';
import type { FileOp } from '../types.js';

const POINTER = 'Follow `AGENTS.md` at the repository root.\n\nScoped rules are in `.github/instructions/`.';

/**
 * Copilot reads `AGENTS.md` on many surfaces and only
 * `.github/copilot-instructions.md` on others (PRD §5.1, §5.3, §13). By
 * default the managed block is a pointer; with `copilotInline` it copies the
 * same always-on core as `AGENTS.md` (exempt from the no-duplication rule).
 * `description` is the VS Code on-demand field, and `applyTo` is what
 * GitHub.com reads. `applyTo` is one double-quoted comma-separated string. A
 * pattern that contains a comma is a plan error. A `glob` fragment with no
 * rendered patterns is omitted. An `auto` fragment in that case still writes
 * `description` and omits `applyTo`. Manual prompts use the `agentinit-`
 * prefix. A workflow that would take the same prompt path is a plan error.
 * Prompt frontmatter uses `description` and, for workflows, `argument-hint`.
 * `agent` stays unset so the current agent runs the prompt. Markers are
 * added by the IO layer.
 */
export const copilotAdapter: TargetAdapter = (ctx) => {
  assertDistinctPromptPaths(ctx.fragments.manual, ctx.workflows);
  const ops: FileOp[] = [copilotInstructionsOp(ctx)];
  for (const fragment of ctx.fragments.glob) {
    const op = globInstruction(fragment);
    if (op !== undefined) ops.push(op);
  }
  for (const fragment of ctx.fragments.auto) ops.push(autoInstruction(fragment));
  for (const fragment of ctx.fragments.manual) ops.push(manualPromptOp(fragment));
  for (const workflow of ctx.workflows) ops.push(workflowPromptOp(workflow));
  return ops;
};

function copilotInstructionsOp(ctx: TargetContext): FileOp {
  const content = ctx.copilotInline
    ? renderCopilotInlineDocument(
        buildCoreSections(ctx, { architectureHref: '../ARCHITECTURE.md' }),
      )
    : document(POINTER);
  return {
    path: '.github/copilot-instructions.md',
    kind: 'managed-block',
    blockId: 'copilot',
    content,
    target: 'copilot',
  };
}

/** A glob rule with no patterns never matches, so the file is omitted. */
function globInstruction(fragment: RenderedFragment): FileOp | undefined {
  const globs = nonemptyGlobs(fragment);
  if (globs.length === 0) return undefined;
  return instructionFile(fragment, globs);
}

/** `description` stays so VS Code can load the rule when no pattern rendered. */
function autoInstruction(fragment: RenderedFragment): FileOp {
  return instructionFile(fragment, nonemptyGlobs(fragment));
}

function instructionFile(fragment: RenderedFragment, globs: readonly string[]): FileOp {
  const lines = [`description: ${yamlScalar(fragment.description)}`];
  if (globs.length > 0) lines.push(`applyTo: ${applyTo(globs)}`);
  return fileOp(
    `.github/instructions/agentinit-${fragment.id}.instructions.md`,
    document(frontmatter(lines), agentRuleBody(fragment)),
  );
}

function nonemptyGlobs(fragment: RenderedFragment): string[] {
  return fragment.globs.filter((glob) => glob.length > 0);
}

/**
 * `applyTo` joins patterns with commas. A comma inside one pattern cannot be
 * told apart from the separator.
 */
function applyTo(globs: readonly string[]): string {
  for (const glob of globs) {
    if (glob.includes(',')) {
      throw new AgentInitError(
        `Glob "${glob}" contains a comma. Copilot applyTo joins patterns with commas, so one pattern cannot contain a comma.`,
      );
    }
  }
  return quoted(globs.join(','));
}

/**
 * Manual prompts and workflows share `.github/prompts/`, and the filename is
 * the slash command. `agentinit-<id>` is reserved for the manual fragment
 * `<id>` only when that fragment is in the plan.
 */
function assertDistinctPromptPaths(
  manuals: readonly RenderedFragment[],
  workflows: readonly RenderedWorkflow[],
): void {
  const manualIds = new Map(manuals.map((fragment) => [manualPromptPath(fragment.id), fragment.id]));
  for (const workflow of workflows) {
    const path = workflowPromptPath(workflow.id);
    const manualId = manualIds.get(path);
    if (manualId !== undefined) {
      throw new AgentInitError(
        `Workflow "${workflow.id}" and manual fragment "${manualId}" both write "${path}". ` +
          'Rename one of them so the Copilot prompt paths differ.',
      );
    }
  }
}

function manualPromptPath(id: string): string {
  return `.github/prompts/agentinit-${id}.prompt.md`;
}

function workflowPromptPath(id: string): string {
  return `.github/prompts/${id}.prompt.md`;
}

function manualPromptOp(fragment: RenderedFragment): FileOp {
  return fileOp(
    manualPromptPath(fragment.id),
    document(frontmatter([`description: ${yamlScalar(fragment.description)}`]), agentRuleBody(fragment)),
  );
}

function workflowPromptOp(workflow: RenderedWorkflow): FileOp {
  const lines = [`description: ${yamlScalar(workflow.description)}`];
  if (workflow.argumentHint !== undefined) {
    lines.push(`argument-hint: ${yamlScalar(workflow.argumentHint)}`);
  }
  return fileOp(workflowPromptPath(workflow.id), document(frontmatter(lines), workflow.body));
}

function fileOp(path: string, content: string): FileOp {
  return { path, kind: 'file', content, target: 'copilot' };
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

/** `applyTo` is one quoted string in the GitHub docs and PRD §5.4. A leading `*` is an alias. */
function quoted(value: string): string {
  return `"${escapeDoubleQuoted(value)}"`;
}

/**
 * Plain when YAML would keep the text. `:` and `#` are always quoted: a colon
 * opens a mapping and a hash starts a comment. A leading `*` is an alias and
 * a leading `[` is a flow sequence. Quotes, backslashes, keywords, and
 * numbers are quoted so a later `yaml.parse` returns the same string
 * (`1e2` would become 100).
 */
function yamlScalar(value: string): string {
  if (isPlainScalar(value)) return value;
  return quoted(value);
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

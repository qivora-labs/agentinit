import { AgentInitError } from '../errors.js';
import { agentRuleBody } from '../plan/render.js';
import type { RenderedFragment, TargetAdapter } from '../plan/types.js';
import type { FileOp } from '../types.js';
import { document, frontmatter, yamlScalar } from './frontmatter.js';

/** PRD §4.4. Antigravity truncates a rule file this large without warning. */
const RULE_BYTE_LIMIT = 24_000;

const encoder = new TextEncoder();

/**
 * Antigravity reads root `AGENTS.md` as always-on, so `always` fragments
 * produce no files (PRD §5.1, §5.3). Scoped rules use Windsurf-style `trigger`
 * frontmatter; a file without a known trigger is silently discarded, so every
 * file carries one. `globs` is one comma-separated scalar, anchored at the
 * repository root like the fragment declares it. Manual fragments and
 * workflows are not rules here: the Antigravity CLI cannot mention rules.
 */
export const antigravityAdapter: TargetAdapter = (ctx) => {
  const ops: FileOp[] = [];
  for (const fragment of ctx.fragments.glob) {
    const op = globRule(fragment);
    if (op !== undefined) ops.push(op);
  }
  for (const fragment of ctx.fragments.auto) ops.push(autoRule(fragment));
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
  return { path: `.agents/rules/agentinit-${fragment.id}.md`, kind: 'file', content, target: 'antigravity' };
}

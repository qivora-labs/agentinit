import { buildCoreSections, renderAgentsCoreDocument } from '../plan/core.js';
import type { TargetAdapter } from '../plan/types.js';

/**
 * Always-on text lives only in this block by default (PRD §5.1). Copilot
 * inline mode may copy the same sections into `.github/copilot-instructions.md`.
 * Scoped fragments and workflows stay on the target context for agent adapters.
 * Markers are added by the IO layer, so this op is the inner content only.
 */
export const agentsMdAdapter: TargetAdapter = (ctx) => {
  const sections = buildCoreSections(ctx);
  return [
    {
      path: 'AGENTS.md',
      kind: 'managed-block',
      blockId: 'core',
      content: renderAgentsCoreDocument(sections, ctx.omitBlockH1.has('AGENTS.md')),
      target: 'shared',
    },
  ];
};

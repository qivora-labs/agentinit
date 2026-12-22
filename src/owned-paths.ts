import { FRAGMENT_ID_PATTERN } from './registry/schema.js';

/**
 * Shared managed-block files from PRD §5.2. Manifest keys for these must use
 * `path#blockId`; the bare path alone is not a valid file key.
 */
const SHARED_BLOCK_FILES = new Set([
  'AGENTS.md',
  'ARCHITECTURE.md',
  'CLAUDE.md',
  '.github/copilot-instructions.md',
]);

/**
 * Managed block ids whose content belongs to the user (PRD §6.1). Agentinit
 * recognizes the markers, never hashes or regenerates the inner text, and
 * never creates these blocks.
 */
export const USER_OWNED_BLOCK_IDS = ['project-domain'] as const;

/** True when `blockId` is a user-owned managed block id. */
export function isUserOwnedBlockId(blockId: string): boolean {
  return (USER_OWNED_BLOCK_IDS as readonly string[]).includes(blockId);
}

/** True when `path` is a shared file that may hold managed blocks. */
export function isSharedBlockFile(path: string): boolean {
  return SHARED_BLOCK_FILES.has(path);
}

/** Prefix / suffix pairs for rule files (`agentinit-<id>` in the middle). */
const RULE_FORMS = [
  { prefix: '.cursor/rules/agentinit-', suffix: '.mdc' },
  { prefix: '.claude/rules/agentinit-', suffix: '.md' },
  { prefix: '.windsurf/rules/agentinit-', suffix: '.md' },
  { prefix: '.github/instructions/agentinit-', suffix: '.instructions.md' },
  { prefix: '.agents/rules/agentinit-', suffix: '.md' },
] as const;

/**
 * Whole-file workflow and manual outputs (`<id>` in the named slot).
 * `.cursor/commands/` stays owned so 0.1.0 leftovers can be deleted as stale.
 * `.windsurf/workflows/` stays owned so Cascade leftovers can be deleted as stale.
 * `.github/prompts/` stays owned so Copilot prompt-file leftovers can be deleted as stale.
 */
const WORKFLOW_FORMS = [
  { prefix: '.cursor/commands/', suffix: '.md' },
  { prefix: '.windsurf/workflows/', suffix: '.md' },
  { prefix: '.github/prompts/', suffix: '.prompt.md' },
] as const;

/**
 * Skill folders: Claude, Cursor, Devin Local, Copilot, and Antigravity skills.
 * Other tools also write `.agents/skills/`, so a path matching here is only a
 * candidate; the manifest and hash checks decide whether agentinit wrote it.
 */
const SKILL_FORMS = [
  { prefix: '.claude/skills/', suffix: '/SKILL.md' },
  { prefix: '.cursor/skills/', suffix: '/SKILL.md' },
  { prefix: '.devin/skills/', suffix: '/SKILL.md' },
  { prefix: '.github/skills/', suffix: '/SKILL.md' },
  { prefix: '.agents/skills/', suffix: '/SKILL.md' },
] as const;

/**
 * True when `path` is a whole-file output agentinit writes (rules, workflows,
 * manuals). Shared managed-block files are checked with `isOwnedBlockKey`.
 */
export function isOwnedPath(path: string): boolean {
  return ownedRuleId(path) !== undefined || isOwnedWorkflowPath(path);
}

/**
 * Fragment id when `path` is an owned rule file (`.cursor/rules/agentinit-<id>.mdc`,
 * and the other agent rule forms). Otherwise undefined.
 */
export function ownedRuleId(path: string): string | undefined {
  for (const form of RULE_FORMS) {
    const id = idBetween(path, form.prefix, form.suffix);
    if (id !== undefined) return id;
  }
  return undefined;
}

/**
 * True when `path` is an owned workflow or skill file (slash-command outputs).
 */
export function isOwnedWorkflowPath(path: string): boolean {
  for (const form of WORKFLOW_FORMS) {
    if (idBetween(path, form.prefix, form.suffix) !== undefined) return true;
  }
  for (const form of SKILL_FORMS) {
    if (idBetween(path, form.prefix, form.suffix) !== undefined) return true;
  }
  return false;
}

/**
 * True when `path` is a shared managed-block file and `blockId` matches the
 * registry id pattern. User-owned ids are never agentinit-owned. The filesystem
 * path alone is not enough for a manifest key.
 */
export function isOwnedBlockKey(path: string, blockId: string): boolean {
  if (!SHARED_BLOCK_FILES.has(path)) return false;
  if (isUserOwnedBlockId(blockId)) return false;
  return FRAGMENT_ID_PATTERN.test(blockId);
}

function idBetween(path: string, prefix: string, suffix: string): string | undefined {
  if (!path.startsWith(prefix) || !path.endsWith(suffix)) return undefined;
  const id = path.slice(prefix.length, path.length - suffix.length);
  if (id.includes('/') || !FRAGMENT_ID_PATTERN.test(id)) return undefined;
  return id;
}

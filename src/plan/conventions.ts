import type {
  ImportStyle,
  LintFormatTool,
  LintFormatToolId,
  PackageManager,
  ProjectConventions,
  TestLocation,
} from '../types.js';
import { markdownInlineCode } from './markdown.js';
import { scriptCommand } from './placeholders.js';

/** Soft budget for the rendered section body (PRD §5.1 / T87). */
export const PROJECT_CONVENTIONS_TOKEN_BUDGET = 120;

/** When many aliases are configured, list this many then say how many more. */
const MAX_ALIASES_LISTED = 3;

const TOOL_LABEL = {
  biome: 'Biome',
  eslint: 'ESLint',
  oxlint: 'oxlint',
  prettier: 'Prettier',
} as const satisfies Record<LintFormatToolId, string>;

export interface ConventionsRenderContext {
  readonly packageManager: PackageManager | null;
  readonly scripts: Readonly<Record<string, string>>;
  /** Prose extension for colocated test patterns (`ts` or `js`). */
  readonly ext: 'ts' | 'js';
}

/**
 * Fixed wording for the AGENTS.md "Project conventions" section (T87).
 * Keep strings here so T92 can tune them without registry fragments.
 * Returns undefined when no fact is present (omit the section).
 */
export function renderProjectConventions(
  conventions: ProjectConventions,
  ctx: ConventionsRenderContext,
): string | undefined {
  const bullets: string[] = [];

  const imports = importBullet(conventions.pathAliases, conventions.importStyle);
  if (imports !== undefined) bullets.push(imports);

  const tests = testLocationBullet(conventions.testLocation, ctx.ext);
  if (tests !== undefined) bullets.push(tests);

  const lint = lintFormatBullet(conventions.lintFormatTools, ctx.packageManager, ctx.scripts);
  if (lint !== undefined) bullets.push(lint);

  if (bullets.length === 0) return undefined;
  return bullets.map((line) => `- ${line}`).join('\n');
}

function importBullet(
  pathAliases: readonly string[] | undefined,
  importStyle: ImportStyle | undefined,
): string | undefined {
  const listed = pathAliases === undefined ? undefined : formatAliasList(pathAliases);

  if (importStyle === 'alias') {
    if (listed !== undefined && pathAliases?.length === 1) {
      const only = pathAliases[0];
      if (only !== undefined) {
        return `**PREFER** the ${markdownInlineCode(only)} alias over relative imports across folders.`;
      }
    }
    if (listed !== undefined) {
      return `**PREFER** path aliases (${listed}) over relative imports across folders.`;
    }
    return '**PREFER** path aliases over relative imports across folders.';
  }

  if (importStyle === 'relative') {
    return '**PREFER** relative imports across folders over path aliases.';
  }

  if (listed === undefined || pathAliases === undefined) return undefined;
  if (pathAliases.length === 1) {
    const only = pathAliases[0];
    if (only === undefined) return undefined;
    return `**PREFER** the ${markdownInlineCode(only)} alias for cross-folder imports when it fits.`;
  }
  return `**PREFER** path aliases (${listed}) for cross-folder imports when they fit.`;
}

function formatAliasList(pathAliases: readonly string[]): string {
  const shown = pathAliases.slice(0, MAX_ALIASES_LISTED).map((alias) => markdownInlineCode(alias));
  const remaining = pathAliases.length - shown.length;
  if (remaining > 0) {
    shown.push(`and ${String(remaining)} more`);
  }
  return shown.join(', ');
}

function testLocationBullet(location: TestLocation | undefined, ext: 'ts' | 'js'): string | undefined {
  if (location === undefined) return undefined;
  switch (location) {
    case 'colocated':
      return `**ALWAYS** put tests next to the file they test (\`*.test.${ext}\`).`;
    case 'separate':
      // Detection treats tests/, test/, and __tests__/ (incl. under src/) as one fact.
      return '**ALWAYS** put tests in a dedicated `tests/`, `test/`, or `__tests__/` folder, not next to sources.';
    default: {
      const unexpected: never = location;
      throw new Error(`Unhandled test location: ${String(unexpected)}`);
    }
  }
}

function lintFormatBullet(
  tools: readonly LintFormatTool[] | undefined,
  pm: PackageManager | null,
  scripts: Readonly<Record<string, string>>,
): string | undefined {
  if (tools === undefined || tools.length === 0) return undefined;

  const lintTools = tools.filter((tool) => tool.id !== 'prettier');
  const hasPrettier = tools.some((tool) => tool.id === 'prettier');
  const lintLabels = lintTools.map((tool) => TOOL_LABEL[tool.id]);
  const lintNames = joinEnglish(lintLabels);
  const lintCmd =
    pm !== null && Object.hasOwn(scripts, 'lint') ? scriptCommand(pm, 'lint') : undefined;

  if (tools.length === 1 && tools[0]?.id === 'biome') {
    if (lintCmd !== undefined) {
      return `**ALWAYS** run \`${lintCmd}\` (Biome) to lint and format before finishing.`;
    }
    return '**ALWAYS** lint and format with Biome before finishing.';
  }

  if (lintCmd !== undefined && lintNames !== undefined && hasPrettier) {
    return `**ALWAYS** run \`${lintCmd}\` (${lintNames}) and format with Prettier before finishing.`;
  }
  if (lintCmd !== undefined && lintNames !== undefined) {
    return `**ALWAYS** run \`${lintCmd}\` (${lintNames}) before finishing.`;
  }
  if (lintNames !== undefined && hasPrettier) {
    return `**ALWAYS** lint with ${lintNames} and format with Prettier before finishing.`;
  }
  if (hasPrettier) {
    return '**ALWAYS** format with Prettier before finishing.';
  }
  if (lintNames !== undefined) {
    return `**ALWAYS** lint with ${lintNames} before finishing.`;
  }
  return undefined;
}

function joinEnglish(parts: readonly string[]): string | undefined {
  const first = parts[0];
  if (first === undefined) return undefined;
  if (parts.length === 1) return first;
  const second = parts[1];
  if (parts.length === 2) {
    return second === undefined ? first : `${first} and ${second}`;
  }
  const last = parts[parts.length - 1];
  if (last === undefined) return first;
  return `${parts.slice(0, -1).join(', ')}, and ${last}`;
}

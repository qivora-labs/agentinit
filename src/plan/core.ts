import { compareText } from '../compare-text.js';
import { AgentInitError } from '../errors.js';
import { getSections } from '../registry/parse.js';
import { renderProjectConventions } from './conventions.js';
import { escapeMarkdownText, headingSlug, markdownDocument, nestHeadings } from './markdown.js';
import { renderBody, scriptCommand, type PlaceholderContext } from './placeholders.js';
import { architectureFragment, nonArchitectureAlways } from './render.js';
import type { RenderedFragment, TargetContext } from './types.js';

/** One always-on section under the AGENTS.md (or Copilot inline) contents list. */
export interface CoreSection {
  readonly title: string;
  readonly body: string;
}

const AGENTS_INTRO =
  "Always-on rules for this project. Scoped rules and workflows stay in each agent's own files.";

const COPILOT_INLINE_NOTE =
  'Copied from `AGENTS.md`. Scoped rules stay in `.github/instructions/`.';

/**
 * Always-on sections shared by `AGENTS.md` and Copilot inline mode (PRD §5.1).
 * Does not include a user-owned `project-domain` block (planner never emits it).
 * `architectureHref` is relative to the output file (root for `AGENTS.md`,
 * `../ARCHITECTURE.md` for `.github/copilot-instructions.md`).
 */
export function buildCoreSections(
  ctx: TargetContext,
  options?: { readonly architectureHref?: string },
): CoreSection[] {
  const sections: CoreSection[] = [];
  const commands = projectCommands(ctx.profile.mode, ctx.placeholders);
  if (commands !== undefined) {
    sections.push({ title: 'Project commands', body: commands });
  }
  const conventions = renderProjectConventions(ctx.profile.conventions, {
    packageManager: ctx.profile.packageManager,
    scripts: ctx.placeholders.scripts,
    ext: ctx.placeholders.ext,
  });
  if (conventions !== undefined) {
    sections.push({ title: 'Project conventions', body: conventions });
  }
  sections.push({
    title: 'Architecture',
    body: architectureSection(
      architectureFragment(ctx),
      options?.architectureHref ?? 'ARCHITECTURE.md',
    ),
  });
  for (const fragment of nonArchitectureAlways(ctx)) {
    const body = fragment.body.trim();
    if (body.length === 0) continue;
    sections.push({ title: fragment.name, body: nestHeadings(body) });
  }
  return sections;
}

/** Full `AGENTS.md` managed-block body (optional H1 when adopt keeps an outside heading). */
export function renderAgentsCoreDocument(sections: readonly CoreSection[], omitH1: boolean): string {
  return coreDocument({
    sections,
    omitH1,
    h1: '# AGENTS.md',
    intro: AGENTS_INTRO,
  });
}

/** Copilot inline managed-block body: same sections as `AGENTS.md`, no H1. */
export function renderCopilotInlineDocument(sections: readonly CoreSection[]): string {
  return coreDocument({
    sections,
    omitH1: true,
    intro: COPILOT_INLINE_NOTE,
  });
}

function architectureSection(fragment: RenderedFragment, href: string): string {
  const summary = getSections(fragment.body).get('Summary')?.trim() ?? '';
  if (summary.length === 0) {
    throw new AgentInitError(`Fragment "${fragment.id}" is missing a "## Summary" section.`);
  }
  return `${summary}\n\nSee [ARCHITECTURE.md](${href}) for the folder map and conventions for new code.`;
}

/**
 * Existing projects list every package script, expanded the same way as
 * `{{scripts.*}}`. Greenfield has no package manager, so the section is omitted.
 */
function projectCommands(mode: 'existing' | 'greenfield', placeholders: PlaceholderContext): string | undefined {
  if (mode !== 'existing' || placeholders.pm === null) return undefined;
  const lines: string[] = [];
  for (const name of Object.keys(placeholders.scripts).sort(compareText)) {
    const command = renderScript(name, placeholders);
    if (command === undefined) continue;
    lines.push(`- \`${command}\``);
  }
  if (lines.length === 0) return undefined;
  return lines.join('\n');
}

function renderScript(name: string, placeholders: PlaceholderContext): string | undefined {
  if (placeholders.pm === null) return undefined;
  if (/^\S+$/u.test(name) && !name.includes('{') && !name.includes('}')) {
    const rendered = renderBody(`{{scripts.${name}}}`, placeholders).trim();
    if (rendered.length > 0) return rendered;
  }
  if (!Object.hasOwn(placeholders.scripts, name)) return undefined;
  return scriptCommand(placeholders.pm, name);
}

function coreDocument(input: {
  readonly sections: readonly CoreSection[];
  readonly omitH1: boolean;
  readonly h1?: string;
  readonly intro: string;
}): string {
  const visible = input.sections.map((section) => ({
    title: escapeMarkdownText(section.title),
    body: section.body,
  }));
  const contents = visible.map((section) => `- [${section.title}](#${headingSlug(section.title)})`).join('\n');
  return markdownDocument([
    ...(input.omitH1 || input.h1 === undefined ? [] : [input.h1]),
    input.intro,
    `## Contents\n\n${contents}`,
    ...visible.map((section) => `## ${section.title}\n\n${section.body.trim()}`),
  ]);
}

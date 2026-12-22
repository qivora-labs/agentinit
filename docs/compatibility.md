# Agent Compatibility

The oldest version of each agent that loads each kind of file `@agentinit/cli` writes. Older versions silently ignore newer formats, so a rule that never loads looks the same as a rule the agent chose to ignore.

**Last verified: 2026-12-18**, against vendor changelogs and release notes for the agents re-checked in this 0.3 release gate (slash-command support for `/agentinit-customize`, Copilot inline surfaces, and Windsurf / Copilot workflows as skills). Claude Code skill floors were carried forward from the prior verify: official skills docs returned HTTP 502 during this gate, so floors rest on that earlier check plus the VS Code / Devin import tables below. Re-verify every row before each release (`docs/release-checklist.md`). Cursor workflows re-verified against [Agent Skills](https://cursor.com/docs/skills) and [Changelog 2.4](https://cursor.com/changelog/2-4). Windsurf workflows re-verified against [Devin Local Customizations](https://docs.devin.ai/desktop/devin-local/customizations), [Skills Overview](https://docs.devin.ai/cli/extensibility/skills/overview), and [Cascade (legacy)](https://docs.devin.ai/desktop/cascade). Copilot workflows re-verified against [Agent Skills reference](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference), [Prompt files](https://code.visualstudio.com/docs/agent-customization/prompt-files), and [Migrate customizations](https://code.visualstudio.com/docs/agent-customization/migrate-customizations).

## Minimums

The **Minimum** column in the README is the highest floor in each agent's rows below.

### Cursor — minimum 2.4

| Output | What we write | Since | Source |
| :--- | :--- | :--- | :--- |
| Rules | `.cursor/rules/agentinit-*.mdc` (`description`, `globs`, `alwaysApply`) | 0.45 | [Changelog 0.45](https://cursor.com/changelog/0-45-x): "`.cursor/rules`: Users can write several repository-level rules to disk". Current format: [Rules](https://cursor.com/docs/rules) |
| Workflows | `.cursor/skills/<id>/SKILL.md`, run as `/<id>` (omitted when Claude Code or Antigravity is also selected) | 2.4 | [Changelog 2.4](https://cursor.com/changelog/2-4): Agent Skills. Directories: [Agent Skills](https://cursor.com/docs/context/skills) (updated 2026-11-23, checked 2026-12-22: project skills in `.agents/skills/` and `.cursor/skills/`, and for compatibility `.claude/skills/`). Help: [Skills](https://cursor.com/help/customization/skills) |
| `AGENTS.md` | Root `AGENTS.md` | Not pinned | [Rules → AGENTS.md](https://cursor.com/docs/rules): "Cursor supports AGENTS.md in the project root and subdirectories." No changelog entry from 0.49 through 2.2 announces it. |

- **`AGENTS.md` has no documented first version.** Community reports on Cursor 1.7.44–1.7.54 (October 2025) say the root file was not attached automatically ([forum](https://forum.cursor.com/t/support-agents-md/133414)). Use a current release if always-on rules matter.
- **Skills replace commands.** Cursor 2.4+ loads project skills from `.cursor/skills/`, `.agents/skills/`, and, for compatibility, `.claude/skills/`. When Cursor is selected with Claude Code or Antigravity, agentinit writes no `.cursor/skills/`, so Cursor uses the `.claude/skills/` or `.agents/skills/` copy. With Claude Code and Antigravity both selected, both of those folders are needed (each of those agents reads only its own), so Cursor may list each workflow twice. Cursor-only projects still get `.cursor/skills/`. Legacy `.cursor/commands/` from 0.1.0 are removed on the next `init` (unedited deleted in place; hand-edited ones are backed up under `.agentinit/backups/` then removed) so Cursor does not keep a second slash entry.
- **`argument-hint` is intentional.** Cursor-only workflow skills include `argument-hint` when the fragment sets it, matching Claude Code skills (PRD §5.4). [Agent Skills](https://cursor.com/docs/skills) does not list that field; unknown frontmatter keys are ignored.

### Claude Code — minimum 2.1.84

| Output | What we write | Since | Source |
| :--- | :--- | :--- | :--- |
| Rules | `.claude/rules/agentinit-*.md` with a YAML list in `paths:` | 2.1.84 | [CHANGELOG](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) 2.1.84: "Rules and skills `paths:` frontmatter now accepts a YAML list of globs". `.claude/rules/` itself: 2.0.64. |
| Workflows | `.claude/skills/<id>/SKILL.md`, run as `/<id>` | 2.1.0 | CHANGELOG 2.0.20: "Added support for Claude Skills". 2.1.0: skills are "visible in the slash command menu by default". Docs: [Skills](https://code.claude.com/docs/en/skills) |
| `AGENTS.md` | `CLAUDE.md` managed block containing `@AGENTS.md` | 0.2.107 | CHANGELOG 0.2.107: "CLAUDE.md files can now import other files". Docs: [Memory → imports](https://code.claude.com/docs/en/memory) |

- Workflow and manual skills set `disable-model-invocation: true` so they run only when you type the command. No changelog entry announces that field. Its first mention is a fix in 2.1.110, and it is documented in [Skills](https://code.claude.com/docs/en/skills). A version that ignores it may also start a workflow on its own. Those skills also set `triggers: [user]` because Devin Local imports `.claude/skills/` and Local/CLI docs name that key for slash-only invocation. [Skills](https://code.claude.com/docs/en/skills): "Claude Code ignores a field it doesn't recognize without reporting an error."
- Claude Code 2.1.277 and later also read `AGENTS.md` directly, but only when the project has no `CLAUDE.md` ([Memory → AGENTS.md](https://code.claude.com/docs/en/memory)). agentinit writes `CLAUDE.md`, so the import above is what loads `AGENTS.md`.

### Windsurf (Devin Desktop) — minimum 3.9.19

| Output | What we write | Since | Source |
| :--- | :--- | :--- | :--- |
| Rules | `.windsurf/rules/agentinit-*.md` (`trigger`, `globs`) | 1.8.2 | [Changelog](https://docs.devin.ai/desktop/changelog) 1.8.2 (May 7, 2025): "Rules files are saved in the workspace, under .windsurf/rules". Current Devin Local still imports the legacy folder: [Devin Local Customizations](https://docs.devin.ai/desktop/devin-local/customizations) |
| Workflows | `.devin/skills/<id>/SKILL.md`, run as `/<id>` (omitted when Claude Code or Antigravity is also selected) | Devin Local | [Devin Local Customizations → Skills](https://docs.devin.ai/desktop/devin-local/customizations): workspace skills load from `.devin/skills/`; `.agents/skills/` and legacy `.windsurf/skills/` are also read. Local shares CLI discovery ([Devin Local](https://docs.devin.ai/desktop/devin-local)). CLI also reads `.claude/skills/` ([Skills Overview](https://docs.devin.ai/cli/extensibility/skills/overview), [Configuration Import](https://docs.devin.ai/cli/reference/configuration/read-config-from)). |
| `AGENTS.md` | Root `AGENTS.md` (always on) | 1.12.25 | Changelog 1.12.25 (October 23, 2025): "Support and fixes for AGENTS.md". Current: [Devin Local Customizations → AGENTS.md](https://docs.devin.ai/desktop/devin-local/customizations) |

- **Skills replace Cascade workflows.** Changelog 3.6.22 (July 29, 2026) deprecated workflows in favor of skills. Changelog 3.9.19 (September 8, 2026): "Cascade has been removed. Devin Local is now the only agent available in Devin Desktop." [Cascade (legacy)](https://docs.devin.ai/desktop/cascade): "Workflows are specific to Cascade — Devin Local does not support them." agentinit writes workflow skills under `.devin/skills/` with `disable-model-invocation: true` and `triggers: [user]` (owner, 2026-12-16). Local/CLI skill docs name `triggers: [user]` for slash-only invocation; [Devin Skills](https://docs.devin.ai/product-guides/skills) also documents `disable-model-invocation: true`. When Claude Code or Antigravity is selected, Devin Local already loads `.claude/skills/` or `.agents/skills/`, so Windsurf writes no skill files. Those skills include `triggers: [user]` so Local stays slash-only. With Claude Code and Antigravity both selected, Devin Local may list each workflow twice. Copilot writes `.github/skills/` (T95). Devin CLI also imports `.github/skills/` ([Skills Overview](https://docs.devin.ai/cli/extensibility/skills/overview), [Configuration Import](https://docs.devin.ai/cli/reference/configuration/read-config-from)). Selecting Windsurf with Copilot and without Claude Code may list each workflow twice until Windsurf also skips skills when Copilot is selected. Legacy `.windsurf/workflows/` from earlier CLIs are removed on the next `init` (unedited deleted in place; hand-edited ones are backed up under `.agentinit/backups/` then removed).

### GitHub Copilot in VS Code — minimum 1.109

| Output | What we write | Since | Source |
| :--- | :--- | :--- | :--- |
| Rules | `.github/instructions/agentinit-*.instructions.md` (`description`, `applyTo`) | 1.102 | [VS Code 1.100](https://code.visualstudio.com/updates/v1_100): `.instructions.md` with `applyTo`. [VS Code 1.102](https://code.visualstudio.com/updates/v1_102): "the large language model can load instructions on demand" from their descriptions, which `auto` rules without `applyTo` rely on. |
| Workflows | `.github/skills/<id>/SKILL.md`, run as `/<id>` | 1.109 | [VS Code 1.108](https://code.visualstudio.com/updates/v1_108/): Agent Skills experimental from `.github/skills`. [VS Code 1.109](https://code.visualstudio.com/updates/v1_109): skills generally available and usable as slash commands, including `disable-model-invocation: true`. Current folders: [Agent Skills reference](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference). |
| `AGENTS.md` | Root `AGENTS.md`, plus a pointer in `.github/copilot-instructions.md` (or inlined core with `--copilot-inline`) | 1.104 | [VS Code 1.104](https://code.visualstudio.com/updates/v1_104): "when you have an `AGENTS.md` file in your workspace root(s), it is automatically picked up" (setting `chat.useAgentsMdFile`, on by default) |

- **Skills replace prompt files.** [Prompt files](https://code.visualstudio.com/docs/agent-customization/prompt-files) (updated 2026-12-15): "Prompt files run only in Local harness sessions." The Local harness "is deprecated and will be removed by February 2027." [Migrate customizations](https://code.visualstudio.com/docs/agent-customization/migrate-customizations): "Copilot harness sessions use agent skills for reusable workflows and do not load `*.prompt.md` files." Conversion adds `disable-model-invocation: true`. agentinit writes workflow and manual skills under `.github/skills/` with `name`, `description`, optional `argument-hint`, and `disable-model-invocation: true` (owner, 2026-12-17). Manual skills use the `agentinit-` prefix so `/agentinit-<id>` stays the command. VS Code Copilot's documented project folder is `.github/skills/`. GitHub Copilot CLI and cloud agent also list `.claude/skills/` and `.agents/skills/` ([GitHub agent skills](https://docs.github.com/en/copilot/concepts/customizations/agent-skills), [CLI skills](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills), [cloud agent skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills)). Copilot always writes `.github/skills/`, even when Claude Code is selected, because the VS Code Copilot harness table does not list `.claude/skills/` as the Copilot native folder. Surfaces that load both folders may list `/new-feature` twice. Eclipse and Xcode do not support agent skills ([customization cheat sheet](https://docs.github.com/en/copilot/reference/customization-cheat-sheet)); those surfaces still see always-on rules through `.github/copilot-instructions.md` when inline mode is on. Legacy `.github/prompts/` from earlier CLIs are removed on the next `init` (unedited deleted in place; hand-edited ones are backed up under `.agentinit/backups/` then removed).
- **Which file each surface reads** (verified 2026-12-18 against [Support for different types of custom instructions](https://docs.github.com/en/copilot/reference/custom-instructions-support)):
  - **Reads `AGENTS.md` (agent instructions)** when supported: VS Code Copilot Chat; Copilot cloud agent; Copilot CLI; GitHub.com code review (and cloud agent). See also [Changelog 2025-08-28](https://github.blog/changelog/2025-08-28-copilot-coding-agent-now-supports-agents-md-custom-instructions/).
  - **Repository-wide instructions only (`.github/copilot-instructions.md`)** — no `AGENTS.md`: GitHub.com Copilot Chat; Visual Studio Copilot Chat; JetBrains / Eclipse / Xcode Copilot Chat (and Visual Studio / JetBrains code review where listed).
  - **Both formats** are supported on overlapping surfaces (VS Code Chat, cloud agent). agentinit defaults to a pointer in `copilot-instructions.md` so those surfaces defer to `AGENTS.md`; use `--copilot-inline` when a surface that ignores `AGENTS.md` must still see the always-on core.
- Before 1.104, `.github/copilot-instructions.md` still loads ([repository instructions](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions)). VS Code Copilot Chat still reads `AGENTS.md` and `.github/copilot-instructions.md` ([custom instructions](https://code.visualstudio.com/docs/agent-customization/custom-instructions)).

### Antigravity — checked against App 2.42.0

Surfaces: the desktop App, IDE extensions, the `agy` CLI, Mobile, and Web. All of them read the same project files. Docs checked 2026-12-22 against App v2.42.0 (released 2026-12-17); IDE and CLI version numbers are not published.

| Output | What we write | Since | Source |
| :--- | :--- | :--- | :--- |
| Rules | `.agents/rules/agentinit-*.md` (`trigger: glob` + `globs`, or `trigger: model_decision` + `description`) | `.agents/` folder name: about 1.18–1.19 (February–March 2026); not pinned | [Rules](https://antigravity.google/docs/rules.md): rules live in `.agents/rules/*.md`; `trigger` is required; a file with no frontmatter or an unknown trigger is silently discarded; a file over 24,000 bytes is truncated. Legacy `.agent/`, `_agents/`, and `_agent/` are still recognized. |
| Workflows | `.agents/skills/<id>/SKILL.md`, run as `/<id>`; manual fragments as `.agents/skills/agentinit-<id>/SKILL.md` | Not pinned | [Skills](https://antigravity.google/docs/skills.md): skills live in `.agents/skills/<name>/SKILL.md` (legacy `.agent/skills/` still read); `description` is required. [Workflows to skills](https://antigravity.google/docs/migration/workflows-to-skills.md): Markdown workflows in `.agents/workflows/` are deprecated and skills take precedence. |
| `AGENTS.md` | Root `AGENTS.md` (always on) | Not pinned | [Customization discovery](https://antigravity.google/docs/customization-discovery.md): `AGENTS.md` and `.agents/` are read in the workspace folder and each parent up to the repository root. `CLAUDE.md` is ignored ([Claude Code migration](https://antigravity.google/docs/migration/claude-code.md)). |

- **Rule format matches Windsurf.** `globs` is one comma-separated string, double-quoted when it starts with `*`. agentinit writes globs relative to the repository root, as fragments declare them; the docs don't say where globs are anchored.
- **Manual fragments are not rules.** The Antigravity CLI cannot mention rules, so `trigger: manual` would work only in the App and IDE. Manual fragments are skills named `agentinit-<id>`, as for Claude Code and Copilot.
- **Skills may start on their own.** Antigravity skill frontmatter has `name`, `description`, and `disable-slash-command`, which hides a skill from the `/` menu but keeps it available to the model. There is no user-only option. agentinit writes `name`, `description`, optional `argument-hint`, `disable-model-invocation: true`, and `triggers: [user]` (owner, 2026-12-22). Antigravity ignores the last two; Cursor, Copilot, and Devin Local read `.agents/skills/` and honor them. Workflow descriptions start with "Run only when the user asks." to discourage unprompted starts.
- **Shared skill folder.** Cursor, Devin Local, and GitHub Copilot CLI and cloud agent also read `.agents/skills/`. When Antigravity is selected, the Cursor and Windsurf adapters write no workflow skills of their own. Claude Code reads only `.claude/skills/` and VS Code Copilot only `.github/skills/`, so those stay, and some duplicate listings remain:
  - Claude Code + Antigravity: Cursor and Devin Local may list each workflow twice (`.claude/skills/` and `.agents/skills/`).
  - Copilot + Antigravity: Copilot CLI and cloud agent may list each workflow twice (`.github/skills/` and `.agents/skills/`), or three times when Claude Code is also selected.
- **Size limit.** A generated rule file of 24,000 UTF-8 bytes or more is a plan error, because Antigravity truncates without warning.
- **Hand-check (pending).** Not yet run in the App or IDE: (1) with the repository root open, a `src/**/*.ts` glob rule loads when editing `src/x.ts`; (2) a `model_decision` rule is offered for a matching task. Record the App/IDE version and results here when done.
- **Skills hand-check (pending).** Not yet run: `/new-feature` runs in the App and in the `agy` CLI; a manual `/agentinit-<id>` skill runs; over three ordinary tasks, note whether the model started a workflow skill without being asked. Record the App and CLI versions and results here when done.

## Other agents that read root `AGENTS.md`

agentinit doesn't write files for these agents, but they load the always-on rules in `AGENTS.md`:

| Agent | Source |
| :--- | :--- |
| OpenAI Codex | [Custom instructions with AGENTS.md](https://developers.openai.com/codex/guides/agents-md): "Codex reads `AGENTS.md` files before doing any work." |
| Amp | [AGENTS.md](https://ampcode.com/docs/customize/agents-md): `AGENTS.md` files in the working directory and its parents "are always included". |
| opencode | [Rules](https://opencode.ai/docs/rules/): "Place an `AGENTS.md` in your project root for project-specific rules." |

## Agent `/init` commands

The README compares agentinit with the `/init` commands some agents ship:

- Claude Code: "Run `/init` to generate a starting CLAUDE.md automatically" ([Memory](https://code.claude.com/docs/en/memory)).
- opencode: "`/init` scans the important files in your repo … and then creates or updates `AGENTS.md`" ([Rules](https://opencode.ai/docs/rules/)).

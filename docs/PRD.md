# `@agentinit/cli` — Product Requirements & Architecture

> **One-Line Pitch:** An open-source, zero-config CLI (`npx @agentinit/cli`) that detects your TypeScript or JavaScript project's stack and generates scoped, version-aware AI coding agent rules, slash-command workflows, and an `ARCHITECTURE.md` for Cursor, Claude Code, Windsurf, and GitHub Copilot — then checks that they stay in sync with your project.

---

## 1. Executive Summary

### 1.1 The Problem
Modern software engineering relies heavily on AI coding agents (Cursor, Claude Code, Windsurf, GitHub Copilot, Codex). However:
1. **Context Drift:** Agents lack architectural memory on new or existing projects, leading to inconsistent patterns, leaky abstractions, and deprecated syntax for the project's actual library versions.
2. **Rule Fatigue:** Developers repeatedly rewrite or copy-paste `AGENTS.md`, `CLAUDE.md`, and Cursor rules across projects, and keep each tool's format in sync by hand.
3. **Prompt Blindness:** Many developers don't know how to write structured, token-efficient rules or workflow prompts that agents reliably follow.
4. **Context Bloat:** A single 1,500-line rule file, or the same rules duplicated across several tool-specific files, overwhelms the agent's context window and gets critical constraints ignored.
5. **Silent Rot:** Rules are written once and never updated. After a library upgrade or a new dependency, agents follow outdated guidance and nobody notices.

### 1.2 The Solution
A fast CLI that acts as **ESLint + Prettier for AI coding agent rules**: it generates correct rules (`init`) and checks they stay correct (`doctor`).
- **100% CLI & open source:** no web dashboard, sign-ups, API keys, token costs, or telemetry.
- **Smart detection:** reads `package.json`, installed versions, lockfiles, `tsconfig.json` / `jsconfig.json`, and folder layout, or guides empty repositories through a short wizard.
- **Curated registry:** stitches reviewed, version-aware Markdown fragments into tool-native configuration.
- **Write once, no duplication:** always-on rules are written once to `AGENTS.md`; scoped rules go to each tool's native scoped format.
- **Safe and repeatable:** never overwrites user-written content; re-running is idempotent; `doctor` detects drift and fails CI.

### 1.3 Target Users

| Persona | Situation | What they need | v0.1 priority |
| :--- | :--- | :--- | :--- |
| **Solo developer** | Building a TypeScript or JavaScript web app with one or two agents | Good rules in under a minute, without learning each tool's format | Primary |
| **Tech lead** (team of 3–15) | Team members use different agents in the same repo | One consistent, committed rule set; CI check that it stays current | Primary |
| **Open-source maintainer** | Contributors arrive with their own agents | Contributors' agents follow project conventions | Secondary |

### 1.4 Key Use Cases
- **UC1 — Existing repo:** run `npx @agentinit/cli` in a Next.js (TypeScript or JavaScript) repo, confirm the detected stack, get rules for every agent the team uses.
- **UC2 — New project:** run it in an empty folder, answer a short wizard, get rules + `ARCHITECTURE.md`, scaffold the app, re-run to refine.
- **UC3 — Mixed-agent team:** one command writes Cursor, Claude Code, Windsurf, and Copilot files with no duplicated content.
- **UC4 — Keep rules current:** after adding a library, re-run `init`; in CI, `doctor` fails when rules drift from `package.json`.
- **UC5 — Try and leave:** remove everything AgentInit generated with one command (`remove --all`), leaving user content intact.

### 1.5 Positioning
- An unrelated unscoped `agentinit` npm package exists in the same space. Docs and the README always show the scoped command (`npx @agentinit/cli`).
- **Naming (decided, T48):** the package is `@agentinit/cli` (we own the `@agentinit` npm org) with a single bin, `agentinit`. We accept that the bin name collides with the unscoped package: `npx agentinit` runs the other tool, and a global install clashes with its global install. Keep exactly one bin. `npx` and `pnpm dlx` run a scoped package's bin only when it is the sole bin (or one is named `cli`), so a second alias would break `pnpm dlx @agentinit/cli`.
- Other tools already compile one rule source to many agents (e.g., `ruler`, `rulesync`). Our differentiation is the **curated, version-aware registry + auto-detection + workflows + `ARCHITECTURE.md` + drift detection**, not multi-agent compilation alone.

### 1.6 Non-Goals
- Generating application code or installing project dependencies.
- Creating folders, moving files, or running framework generators (`create-next-app`, `create vite`).
- Calling any LLM or remote API at runtime.
- Supporting Python, Go, or mobile projects in v0.1 (see roadmap). JavaScript is supported from v0.2.

### 1.7 Terminology
- **Fragment:** one Markdown rule or workflow file in `registry/`, with YAML frontmatter.
- **Target:** an agent output adapter (Cursor, Claude Code, Windsurf, Copilot, Antigravity). `AGENTS.md` is always written and is not a selectable target.
- **Profile:** the detected (or wizard-provided) description of a project.
- **Managed block:** a marked section inside a shared file that AgentInit owns.
- **Manifest:** `.agentinit/manifest.json`, the record of selections and generated content.

---

## 2. Core Product Pillars

| Pillar | Name | Description | Output Artifact(s) |
| :--- | :--- | :--- | :--- |
| **1** | **Scoped Micro-Rules Engine** | Compiles modular rules so agents only load relevant context. Always-on content is written once. | `AGENTS.md`, `.cursor/rules/*.mdc`, `.claude/rules/*.md`, `.windsurf/rules/*.md`, `.github/instructions/*.instructions.md`, `.agents/rules/*.md` |
| **2** | **Pre-Built Workflows** | Generates structured slash commands (§5.5) so developers can trigger senior-level workflows without writing prompts. | `.cursor/skills/*/SKILL.md`, `.claude/skills/*/SKILL.md`, `.devin/skills/*/SKILL.md`, `.github/skills/*/SKILL.md` |
| **3** | **Architecture Map** | Describes the project's **current** layout, what belongs where, and allowed dependency directions. Target conventions apply to new code only. No folders are created or moved. | `ARCHITECTURE.md` |
| **4** | **Composable Fragment Registry** | Atomic, version-aware Markdown fragments with validated frontmatter and cited sources, bundled in the npm package and contributed via PRs. | Internal `registry/**/*.md` |
| **5** | **Zero-API Customizer** *(v0.3)* | A slash command that uses the developer's own IDE agent to interview them about business logic and write domain rules into a managed section. | `/agentinit-customize` in every target |
| **6** | **Safe Lifecycle & Drift Detection** | Managed blocks, a manifest with content hashes, idempotent re-runs, `remove --all`, and a read-only `doctor` check (v0.1); `add` / `remove <id>` / `update` in v0.3. | `.agentinit/manifest.json` |

---

## 3. User Experience & CLI Workflows

### 3.1 Command Interface
```bash
# Default interactive mode (detects existing vs. empty repo; re-syncs if already initialized)
npx @agentinit/cli
npx @agentinit/cli init

# Non-interactive mode (detected defaults, never prompts, never overwrites user content)
npx @agentinit/cli init --yes

# Preview the files that would be written, with diffs, without touching disk
npx @agentinit/cli init --dry-run

# Target specific agents
npx @agentinit/cli init --agents cursor,claude

# Check that generated rules match the project (read-only; exit 2 on issues)
npx @agentinit/cli doctor
npx @agentinit/cli doctor --format github   # GitHub Actions annotations (doctor only)
npx @agentinit/cli doctor --strict          # warnings fail (doctor only)

# Browse available fragments
npx @agentinit/cli list
npx @agentinit/cli list --category library

# Remove everything agentinit generated (v0.1)
npx @agentinit/cli remove --all

# Skip slash-command workflow files
npx @agentinit/cli init --no-workflows

# Lifecycle (v0.3)
npx @agentinit/cli add zustand tanstack-query
npx @agentinit/cli remove zustand
npx @agentinit/cli update
```

**Global flags**

| Flag | Behavior |
| :--- | :--- |
| `--yes`, `-y` | Never prompt; use the defaults in §3.5. Required when stdin is not a TTY (except `update`, which never prompts). |
| `--dry-run` | Print the planned file tree and diffs for files that already exist; write nothing. New files are listed, not diffed. |
| `--agents <list>` | Comma-separated subset of `cursor,claude,windsurf,copilot,antigravity`. `AGENTS.md` is always written. |
| `--cwd <path>` | Run against another directory. |
| `--force` | Replace unmanaged and edited files after backing them up (§6.4). |
| `--json` | Machine-readable output (for `init`, `list`, `doctor`, `remove`, `update`, `add`, and `--dry-run`). |
| `--no-workflows` | On `init`, omit slash-command workflow files and store `selections.workflows: false`. |
| `--copilot-inline` | On `init`, copy the always-on core into `.github/copilot-instructions.md` and store `selections.copilotInline: true`. |
| `--no-copilot-inline` | On `init`, keep a pointer to `AGENTS.md` in `.github/copilot-instructions.md` and store `selections.copilotInline: false`. |

**`doctor`-only flags**

| Flag | Behavior |
| :--- | :--- |
| `--format <text\|github>` | Output format (default `text`). `github` prints one `::error` / `::warning` workflow command per issue, then the plain-text summary. Not combined with `--json` (exit `1`). No auto-detect from `GITHUB_ACTIONS`. |
| `--strict` | Warnings count as failures for the exit code (`2`) and for `--json` `ok`; each issue's `severity` field is unchanged. |

**Exit codes:** `0` success · `1` error (including unsupported project) · `2` `doctor` found issues · `130` cancelled by the user.

**Terminal presentation.** On a Unicode TTY, `init` always opens (first run and every re-run) with a blank gap, then a gray tracked "Qivora Labs" kicker, then the Needle block wordmark: AGENT in the terminal foreground, INIT in cyan, then the tagline "rules for the agents in this repo". A terminal without Unicode, or narrower than 60 columns, prints `Qivora Labs` above `AGENT  INIT` in those same two colors. `list` and `doctor` open with a one-line header instead (the product name in the terminal foreground, then the command name in gray), because they are run often. Status lines use icons, and the session closes with a bottom rule. Interactive `init` uses the existing Clack spinner while it reads the project and while it writes or previews rules, and skips the spinner when a conflict prompt is about to take the terminal. `--help` on a TTY prints the wordmark above the help text and does not print a closing rule.

On a TTY, the `init` report groups written files by agent (count and folder per agent, shared files by name) instead of printing every path. The full file tree is printed by `--dry-run`, by the review step's "Preview changes" (§3.2 step 6, §3.3 step 6), and on a stream that is not a TTY. Text inside the Clack frame fits the terminal width: prompt hints are kept short and long lines wrap under the rail instead of past it.

`--json`, `--version`, and a stream that is not a TTY stay plain: no wordmark, no icons, and no color. `--version` prints only the version. A closing line that only exists as chrome (such as "Rules written.") is omitted from pipes. `NO_COLOR` and `TERM=dumb` disable color. Generated files are never styled. The palette is cyan for INIT, the diamond, and info; AGENT uses the terminal foreground. Green is success, yellow is warnings, and red is errors. This uses `@clack/prompts` and `picocolors` only.

### 3.2 Flow A: Empty / Greenfield Project
Triggered when the directory contains no `package.json` and nothing other than ignorable files (`.git`, `README.md`, `LICENSE`, `.gitignore`, `.editorconfig`, `.agentinit/`).

1. **Framework** (single list, grouped by type):
   - *Web frontend:* React (Vite)
   - *Full-stack web:* Next.js (App Router), Next.js (Pages Router)
   - *Backend / API:* Node.js + Express, Node.js + Fastify
   - *Other:* Other project (library, CLI, scripts) — no framework rules; base rules only (§3.6)
2. **Language:** TypeScript Strict — *recommended* · TypeScript · JavaScript · JavaScript with JSDoc
3. **Libraries** (multi-select, filtered by framework compatibility):
   - *State & Data:* Zustand, TanStack Query
   - *Styling & UI:* Tailwind CSS v4, shadcn/ui
   - *Forms & Validation:* React Hook Form + Zod
   - *Testing:* Vitest, Playwright
4. **Architecture:** `Feature-Based` (`src/features/<domain>`) — *recommended* · `Layered / Clean` · `Atomic Design` · `Flat / Minimal` · `Modular / By Concern`
5. **Target Agents** (multi-select): Cursor · Claude Code · Windsurf · GitHub Copilot · Antigravity. The first four are pre-selected; Antigravity is not, because a greenfield folder has no Antigravity files (§3.5). Each option's hint names the folder it writes. The prompt shows a hint on checked options and on the focused one, so Antigravity's hint appears once the cursor reaches it. Putting the folder in the label instead would repeat every folder in the confirmed-answer line.
6. **Review & Write:** before anything is written, a review card shows the file count per agent, the shared files, the always-on token estimate against its budget, and how many existing files will need a decision (§6.3). Options: *Write files* (default) · *Preview changes* (prints the dry-run output, then returns to the card) · *Change setup* (runs steps 1–5 again with the current answers preselected). Then it writes rules + `ARCHITECTURE.md`. The project-commands section of `AGENTS.md` is omitted because no `package.json` exists yet.
7. **Next step hint:** prints the matching generator command (e.g., `pnpm create next-app@latest`) and recommends re-running `npx @agentinit/cli` after scaffolding (§3.4). For "Other project", it only recommends re-running after creating `package.json`. The generator command is highlighted as a command, not printed as a plain status line.

The wizard opens with one line saying that no `package.json` was found and a new project is being set up. Each question shows its position (for example, "2/5"); the count drops by one when the library step is skipped or `--agents` skips the agent step.

> Some framework generators refuse to run in a non-empty directory. The hint tells users to scaffold first when possible, or to scaffold into a subfolder and move files.

Greenfield mode requires interactive input: with `--yes` it exits with code `1` and asks the user to run interactively.

### 3.3 Flow B: Existing Project (Auto-Detection)
Triggered when `package.json` exists in the target directory.

**Monorepo root (checked first):** a root is `pnpm-workspace.yaml` (pnpm), a non-empty `package.json` `workspaces` field (npm; Yarn uses the same field and has no separate id), `turbo.json` (Turborepo), `nx.json` (Nx), or `lerna.json` (Lerna). The CLI prints *"This directory is a monorepo root (pnpm). Run inside a single package."* (the parentheses hold `pnpm`, `npm`, `turbo`, `nx`, or `lerna`) and exits with code `1`, before language detection. A JavaScript monorepo root gets this message.

1. **Language detection:** TypeScript when `tsconfig.json` or a `typescript` dependency exists (a tsconfig that only enables `checkJs` stays TypeScript). Otherwise JavaScript: suggest `javascript-jsdoc` when `checkJs` is on (from `jsconfig.json`), else `javascript`. Strictness / JSDoc remain customizable in *Customize*.
2. **Repository Scan:**
   - **Lookup root:** the nearest directory that has a recognised lockfile (`pnpm-lock.yaml`, `yarn.lock`, `bun.lock`, `bun.lockb`, `package-lock.json`), starting at the project directory and never above the git root. With no git repository, only the project directory is used. A workspace marker alone does not extend the search. When the project has its own lockfile, or none is found, the lookup root is the project.
   - **Packages:** resolves real versions from `node_modules/<pkg>/package.json` (project directory, then each parent up to the lookup root), then the lockfile at the lookup root, then the semver range in `package.json` (handles `^`, `~`, `workspace:*`, `catalog:`, `npm:` aliases). A `node_modules` symlink is read only when its canonical target stays inside the lookup root; otherwise the lockfile is used. The lockfile read for versions is the first that exists among `pnpm-lock.yaml`, `yarn.lock`, `bun.lock`, and `package-lock.json`; `bun.lockb` is not read. For pnpm, the importer is the POSIX path from the lookup root to the project (`.` when they are the same). For Yarn, the package.json specifier picks the matching lockfile descriptor (classic `name@<range>` or berry `name@npm:<range>`). For Bun, `packages["<name>"][0]` supplies the version, and a workspace-scoped `packages["<pkgName>/<name>"]` entry wins when present. For npm, a nested `packages["<path>/node_modules/<pkg>"]` entry wins over a hoisted `packages["node_modules/<pkg>"]` entry.
   - **Marker files:** detects tools that aren't npm packages (e.g., shadcn/ui via `components.json`). Marker files, `tsconfig.json` / `jsconfig.json`, and layout stay in the project directory.
   - **Package manager:** the project's `packageManager` field, then the `packageManager` field of the `package.json` at the lookup root, then the lockfile at the lookup root (`pnpm-lock.yaml`, `yarn.lock`, `bun.lock`, `package-lock.json`).
   - **Scripts:** only scripts that actually exist (`build`, `dev`, `lint`, `test`, `typecheck`) are documented, using the detected package manager.
   - **Compiler config:** prefers `tsconfig.json` when present (JSONC, `extends`, `strict`, `allowJs`, `checkJs`, `paths`); otherwise reads `jsconfig.json` for `paths` and `checkJs`. Records `allowJs`, `checkJs`, and module system from `package.json` `"type"` (`"module"` → esm, `"commonjs"` → cjs, otherwise unset) on the profile every run; these facts are not stored in the manifest. The plan layer states the module system in JavaScript language rules (`{{moduleSystem}}`): bundler frameworks (`nextjs-app-router`, `nextjs-app-router-15`, `nextjs-pages-router`, `react-vite`, `react-vite-18`) count as ES modules; otherwise `"type": "module"` → ES modules and everything else on an existing project → CommonJS (Node's default when `"type"` is absent). Greenfield without a bundler drops the line.
   - **Layout:** `src/` vs. root (`.ts` / `.tsx` / `.js` / `.jsx` / `.mjs` / `.cjs`; declaration files do not count); Next.js `app/` and/or `pages/` (both fragments are selected when both exist); architecture inference with a confidence score.
   - **Project conventions:** path aliases, test location, lint and format tools, and import style from static analysis (see **Project conventions** below). Re-detected every run; not stored in the manifest.
   - **Existing agent files:** `AGENTS.md`, `CLAUDE.md`, `.cursor/`, `.cursorrules`, `.claude/`, `.windsurfrules`, `.windsurf/`, `.devin/`, `.github/copilot-instructions.md`, `.github/instructions/`, `.agents/rules/`, `.agents/workflows/`, `.agent/`. `.devin/` is Windsurf's directory in Devin Desktop and preselects `windsurf`, the same as `.windsurf/` and `.windsurfrules`. Scoped rules stay in `.windsurf/rules/`; workflows are skills under `.devin/skills/` (§5.2). `.agents/rules/`, `.agents/workflows/`, and the legacy `.agent/` preselect `antigravity`; `.agents/skills/` alone does not, because other agents read it too.
   - **Subdirectory:** if run below the git root, notes it and offers to use the git root instead.

**Project conventions** (v0.3; detected without an LLM):
- **Sampling:** at most 200 source files and 64 KB of each; skip `node_modules`, build output, and the same gitignored-style folders the layout scan skips. Stop early once the import-style ratio is settled.
- **Path aliases:** `compilerOptions.paths` keys from `tsconfig.json` or `jsconfig.json` (after `extends`).
- **Import style:** among cross-folder imports in the sample, report `alias` or `relative` only when one style is at least 70%; otherwise omit. Same-folder `./foo` and bare package specifiers are ignored.
- **Test location:** `colocated` (`*.test.*` / `*.spec.*` next to sources), `separate` (a top-level `tests/`, `test/`, or `__tests__/` — including under `src/` — holds most tests), or omit when mixed/unknown.
- **Lint and format tools:** ESLint (flat or legacy), Biome, Prettier, and oxlint from config files and `package.json` keys / `devDependencies`; each reported with its config file path (`package.json` when that is the only signal).
- **Manifest:** convention facts are not stored. `doctor` regenerates `AGENTS.md` and reports drift as `outdated` when a convention changes (no new issue kind).
3. **Version Check:** a detected package whose version is outside every fragment's `appliesTo` range (e.g., Tailwind v3 when only a v4 fragment exists) is skipped with a notice: *"tailwindcss@3 detected — no matching rules yet."*
   - No supported framework detected (e.g., a CLI, library, or an unsupported framework) → continue with base rules (§3.6).
4. **Summary Confirmation:** a formatted box showing the detected stack, package manager, layout, and architecture. Labels are aligned in one column and values in another. Each framework or library shows the version of the package it was detected from; other package versions are not listed. Architecture confidence is shown in words (*likely* at ≥ 0.7); the number is shown only below 0.7, next to the question it triggers.
   - *"Use this configuration, or customize?"*
   - Low-confidence architecture (< 0.7) prompts instead of guessing.
5. **Agent Selection:** multi-select, pre-selecting agents whose config already exists (Cursor, Claude Code, Windsurf, and Copilot if none; Antigravity only when its files exist).
6. **Review:** the same review card as §3.2 step 6. *Change setup* goes to the customize prompts, then agent selection.
7. **Conflict Resolution:** per existing unmanaged file (§6.3).
8. **Write & Report:** writes files, then prints the report (grouped by agent on a TTY, §3.1), the always-on token estimate against its budget, and next steps: review the changes with `git diff`, try a workflow such as `/new-feature`, and run `npx @agentinit/cli doctor` to check for drift. Next steps for an existing project are TTY-only chrome.

### 3.4 Re-Running `init`
`init` is idempotent and is the update path in v0.1.
- When a manifest exists, its selections become the defaults. The CLI re-detects the project and lists framework and library ids that were added or removed. Ids in `selections.excluded` are omitted from that list and from the defaults, and the summary card shows them on one muted line (for example *"Excluded: Zustand"*). Layout is included when a greenfield manifest meets a new `package.json`. The manifest does not store package versions, so a version change is left out of that list. Unsupported-version notices and legacy-file warnings are included in the same summary.
- **Non-interactive re-sync** (`init --yes`, `update`, `add`, and `remove <id>`): frameworks and libraries are the union of fresh detection and the saved selection, minus `excluded`. Newly detected packages are still added; a saved id whose package is gone, out of range, or was added with `add --force` stays selected until Customize, `remove <id>`, or exclusion. The interactive Added / Removed summary still compares detection-only lists so the change list stays honest.
- **Language family drift:** when the project moves between JavaScript (`javascript` / `javascript-jsdoc`) and TypeScript (`typescript` / `typescript-strict`), the change list includes a Language line (saved → detected). *Use this configuration* adopts the detected language id for that family; *Customize* can override. Switching only within a family (strictness or JSDoc) is a preference and is not listed.
- Content is regenerated under the safe-write rules in §6. If nothing changed, nothing is written and the CLI prints *"Already up to date."* Those notices and warnings are still printed. The up-to-date shortcut also ignores excluded ids when comparing selections to detection, and treats a language-family mismatch as a change (so the shortcut does not run).
- Interactive re-run: when the saved selections still match detection and no file would change, the CLI says so first (*"Already up to date"* with the file and agent counts), then asks *Done* (default) · *Change setup*. It does not ask "Use this configuration, or customize?" in that case.
- A greenfield manifest followed by a scaffolded project switches to existing mode automatically, keeping the chosen architecture and agents, and adds the project-commands section.
- In *Customize*, deselecting a fragment that detection suggested adds its id to `selections.excluded`; selecting it again removes the id. Ids that are no longer in the registry are dropped with a notice.
- *Customize* also asks *"Include workflows (slash commands)?"* (yes/no), preselecting the saved `selections.workflows` value (default yes). Turning workflows off on a re-run removes previously generated workflow files through the stale-file path.
- When Copilot is among the selected agents, *Customize* asks whether to copy always-on rules into `.github/copilot-instructions.md` (Copilot inline mode), preselecting `selections.copilotInline` (default no). Greenfield and `--yes` paths set the flag only via `--copilot-inline` / `--no-copilot-inline`.
- When `manifest.cliVersion` is a newer major or minor than the running CLI, `init` exits `1` with a message to run that version or newer, unless `--force` is passed. A same major.minor with an older patch only warns and continues. An invalid `cliVersion` warns and never blocks. The notice *"Set up with agentinit \<manifest\> · running \<cli\>"* is printed (and included in `--json` notices) whenever the versions differ.
- When the manifest is valid JSON but fails the schema, and `cliVersion` is valid semver newer than the running CLI (major, minor, or patch), `init` exits `1` with the same upgrade message and version notice. It never suggests fixing or deleting the manifest. `--force` does not override this case: there are no readable selections to continue with, and nothing is written.

### 3.5 Non-Interactive Defaults (`--yes`)
Every prompt has a defined non-interactive answer:

| Prompt | Default with `--yes` |
| :--- | :--- |
| Greenfield wizard (no manifest) | Exit `1`: interactive input required |
| Greenfield with an existing manifest | Re-sync from saved selections (same non-interactive path as an existing project; §3.4) |
| Existing JavaScript project | Detected language defaults (`javascript` or `javascript-jsdoc` when `checkJs` is on) |
| Language family changed (JS ↔ TS) on re-run | Switch to the detected family default id; print a notice; regenerate |
| Monorepo root | Exit `1` with instructions to run inside a package |
| Below the git root | Stay in the current directory |
| Use detected configuration | Yes |
| Low-confidence architecture | `flat` (makes the fewest structural claims), with a notice |
| Agent selection | Agents whose config already exists; Cursor, Claude Code, Windsurf, and Copilot if none (Antigravity only when its files exist or `--agents` names it) |
| Include workflows (slash commands)? | Saved `selections.workflows`, or `true` when unset; `--no-workflows` forces `false` |
| Review before writing | Skipped; files are written directly |
| Already up to date: Done or Change setup | Done |
| Existing unmanaged shared file | Adopt (§6.3) |
| Existing unmanaged non-shared file | Skip and report |
| Managed content edited by hand | Skip and report (stale `.cursor/commands/*.md`, `.windsurf/workflows/*.md`, and `.github/prompts/*.prompt.md` leftovers are backed up and removed; §6.3) |
| `selections.excluded` | Kept as saved; `--yes` never adds or removes excluded ids |
| `selections.workflows` | Kept as saved unless `--no-workflows` is passed |

`conflictsWith` checks apply only to manual selections. Detected packages are always honored, even if their fragments normally conflict (a project really using Jest and Vitest gets both), except ids listed in `selections.excluded`, which stay out of the defaults.

### 3.6 Projects Without a Supported Framework
JavaScript and TypeScript libraries, CLIs, scripts, and projects using a framework the registry doesn't cover yet are **supported with base rules**:
- Generated: architecture, language, compatible libraries, workflows, `ARCHITECTURE.md`, and project commands.
- Libraries with `compatibleWith` are dropped during detection when no compatible framework is selected, so the saved selections, resolve step, and manifest stay aligned. Libraries without `compatibleWith` (e.g., Vitest) are kept.
- When a library is dropped because no framework was selected, the notice names what it needs: *"Tailwind CSS needs a supported framework (Next.js, React + Vite); none was selected."* When a framework was selected but is outside that library's `compatibleWith`, the notice is *"… was skipped — it targets a different framework."*
- An unsupported package version produces **one** *"pkg@version detected — no matching rules yet."* notice per package. That notice is omitted when another fragment for the same package matched.
- The summary shows *"Framework: none detected"* and a notice: *"No framework rules matched; generating base rules."* With `--yes`, this is not an error.
- `doctor` doesn't report a missing framework as an issue.
- Manifest `selections.frameworks` and `selections.libraries` list only ids that remain in the resolved fragments.

---

## 4. Technical Architecture

### 4.1 Pipeline
**detect → resolve → plan → apply**

- `detect` builds a `ProjectProfile` from disk (or from wizard answers).
- `resolve` selects registry fragments for that profile (compatibility, `appliesTo`, requires/conflicts).
- `plan` turns fragments into a list of `FileOp`s per target. **Pure and snapshot-tested.**
- `apply` is the only step that touches disk: diff, conflict prompts, atomic writes, backups, manifest update. `--dry-run` stops before `apply`; `doctor` compares the plan with disk and never writes.

### 4.2 Repository Structure
```text
@agentinit/cli/
├── src/
│   ├── cli.ts                       # Entry: argument parsing (cac) & command routing
│   ├── commands/
│   │   ├── init.ts
│   │   ├── list.ts
│   │   ├── doctor.ts
│   │   ├── add.ts                   # v0.3
│   │   ├── remove.ts                # v0.3
│   │   └── update.ts                # v0.3
│   ├── detect/
│   │   ├── index.ts                 # Orchestrator → ProjectProfile
│   │   ├── typescript-gate.ts
│   │   ├── packages.ts              # Installed versions, lockfile, package manager, scripts, marker files
│   │   ├── tsconfig.ts              # JSONC + extends (get-tsconfig)
│   │   ├── layout.ts                # srcDir, app/pages, architecture + confidence
│   │   ├── conventions.ts           # Path aliases, tests, lint/format, import style (v0.3)
│   │   ├── workspace.ts             # Monorepo detection
│   │   └── existing-agents.ts
│   ├── registry/
│   │   ├── schema.ts                # zod schema for frontmatter
│   │   ├── load.ts                  # Bundled registry
│   │   ├── load-team.ts             # `.agentinit/fragments/*.md` (v0.3)
│   │   ├── merge.ts                 # Pure bundled + team merge (v0.3)
│   │   └── resolve.ts               # Compatibility, appliesTo, requires/conflicts
│   ├── plan/
│   │   ├── build-plan.ts            # Fragments → FileOp[]
│   │   └── placeholders.ts          # {{src}}, {{pm}}, {{scripts.*}}
│   ├── targets/                     # One adapter per output; pure functions
│   │   ├── agents-md.ts
│   │   ├── cursor.ts
│   │   ├── claude.ts
│   │   ├── windsurf.ts
│   │   ├── copilot.ts
│   │   ├── antigravity.ts
│   │   ├── frontmatter.ts       # YAML frontmatter helpers shared by adapters
│   │   └── architecture-md.ts
│   ├── io/
│   │   ├── manifest.ts              # .agentinit/manifest.json + hashes
│   │   ├── managed-block.ts         # begin/end marker merge
│   │   └── apply.ts                 # Diff, conflicts, atomic write, backup
│   ├── ui/                          # @clack/prompts wizard, summary box, token report
│   └── types.ts
├── registry/                        # COMMUNITY CONTRIBUTION ZONE
│   ├── architectures/   feature-based.md · layered.md · atomic-design.md · flat.md · modular.md
│   ├── languages/       typescript-strict.md · typescript.md · javascript.md · javascript-jsdoc.md
│   ├── frameworks/      nextjs-app-router.md · nextjs-app-router-15.md · nextjs-pages-router.md · react-vite.md · react-vite-18.md · express.md · express-4.md · fastify.md
│   ├── libraries/       tailwind.md · shadcn.md · tanstack-query.md · zustand.md · react-hook-form-zod.md · vitest.md · jest.md · playwright.md
│   ├── workflows/       new-feature.md · review-arch.md · refactor.md · write-tests.md
│   └── meta/            customize.md (v0.3)
├── tests/
│   ├── fixtures/                    # Sample repos (§8)
│   └── *.test.ts
├── scripts/
│   └── check-registry.ts            # CI: schema, budgets, required sections, glob rules, freshness
├── docs/
│   └── PRD.md
├── .changeset/
├── .github/
│   ├── workflows/                   # ci.yml, release.yml
│   └── CODEOWNERS
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── package.json
├── tsconfig.json
└── tsdown.config.ts
```

**Runtime dependencies:** `@clack/prompts`, `picocolors`, `cac`, `zod`, `yaml`, `semver`, `get-tsconfig`, `tinyglobby`, `diff`.
**Tooling:** pnpm, TypeScript 6 (strict), tsdown, Vitest, ESLint + typescript-eslint, changesets, publint. Node `^22.18.0 || ^24.11.0 || >=26.0.0`.
TypeScript stays on `~6.0` until `typescript-eslint` supports TypeScript 7.

The bundled registry is resolved at runtime by locating the package root (the nearest `package.json` above the running module, found via `import.meta.url`) and joining `registry/`. This works from both `src/` (tests) and `dist/` (published), and is verified by a smoke test that installs the packed tarball.

**Tests:** unit tests live in `tests/<module>/*.test.ts` mirroring `src/`; end-to-end tests run the CLI against copies of `tests/fixtures/*`.

### 4.3 Core Types (`src/types.ts`)
```typescript
export type AgentTarget = 'cursor' | 'claude' | 'windsurf' | 'copilot' | 'antigravity';

export type Language = 'typescript-strict' | 'typescript' | 'javascript' | 'javascript-jsdoc';

/** From package.json `"type"`. null when absent or unrecognized. */
export type ModuleSystem = 'esm' | 'cjs';

export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

export type FragmentCategory = 'architecture' | 'language' | 'framework' | 'library' | 'workflow';

/** How a rule is activated; see the mapping in §5.3 */
export type FragmentScope = 'always' | 'glob' | 'auto' | 'manual';

/** Dominant import style among cross-folder imports. */
export type ImportStyle = 'alias' | 'relative';

/** Where most test files live. Mixed or unknown is omitted. */
export type TestLocation = 'colocated' | 'separate';

export type LintFormatToolId = 'eslint' | 'biome' | 'prettier' | 'oxlint';

export interface LintFormatTool {
  readonly id: LintFormatToolId;
  /** POSIX path relative to the project root (config file or `package.json`). */
  readonly configPath: string;
}

/** Every field optional so an unknown fact renders nothing. Not stored in the manifest. */
export interface ProjectConventions {
  readonly pathAliases?: readonly string[];
  readonly testLocation?: TestLocation;
  readonly lintFormatTools?: readonly LintFormatTool[];
  readonly importStyle?: ImportStyle;
}

export interface ProjectProfile {
  root: string;
  mode: 'existing' | 'greenfield';
  /** package.json `name`, or null when absent / greenfield */
  name: string | null;
  packageManager: PackageManager | null;   // null in greenfield mode
  srcDir: '' | 'src';
  language: Language;
  /** From compilerOptions; re-detected every run, not stored in the manifest */
  allowJs: boolean;
  checkJs: boolean;
  moduleSystem: ModuleSystem | null;
  /** Package name → resolved version (e.g. { next: '15.3.1' }) */
  packages: Record<string, string>;
  scripts: Record<string, string>;
  frameworks: string[];                    // fragment ids; may be empty (§3.6); Next.js app + pages can coexist
  libraries: string[];                     // fragment ids
  architecture: { id: string; confidence: number };
  /** Existing folders under srcDir (depth ≤ 2), used for the descriptive ARCHITECTURE.md */
  folders: string[];
  /** Path aliases, test location, lint/format tools, import style; re-detected every run */
  conventions: ProjectConventions;
  agents: AgentTarget[];
  existingAgentFiles: string[];
  isMonorepo: boolean;
}

export interface FileOp {
  path: string;                            // POSIX, relative to root
  kind: 'file' | 'managed-block';
  blockId?: string;                        // for managed blocks
  content: string;
  target: AgentTarget | 'shared';
}
```

### 4.4 Registry Fragment Standard (`registry/**/*.md`)
Every rule fragment follows the **3-Part Rule Formula**:
1. **Boundary:** where the code lives and how modules interact.
2. **Directives:** imperative `ALWAYS` / `NEVER` / `PREFER` constraints, never vague suggestions.
3. **Contract:** a brief Good vs. Anti-Pattern snippet.

`check-registry` enforces the formula mechanically: every rule fragment contains at least one directive keyword (`ALWAYS`, `NEVER`, `PREFER`, `FORBID`, `DEFAULT`) and at least one fenced code block.

Architecture fragments additionally contain a `## Summary` section (≤ 10 lines, copied into `AGENTS.md`) and a `## Map` section (used for `ARCHITECTURE.md`). Framework fragments may include an optional `## Map` section in the same table format; when present, `ARCHITECTURE.md` merges those rows with the architecture map when matching detected folders. Agent rule files omit framework `## Map` so the folder table is not duplicated outside `ARCHITECTURE.md`. Workflow fragments follow the structure in §5.5.

**Frontmatter schema** (validated with zod at build time and in CI):

| Field | Required | Description |
| :--- | :--- | :--- |
| `id` | ✓ | Stable kebab-case id; never renamed once published |
| `name` | ✓ | Display name |
| `category` | ✓ | `architecture` · `language` · `framework` · `library` · `workflow` |
| `version` | ✓ | Fragment content version (semver) |
| `order` | ✓ | Sort order in shared files (10 arch, 20 lang, 30 framework, 40 library) |
| `description` | ✓ | One line; shown in pickers and used for description-based activation |
| `hint` | | Short picker hint (≤ 48 characters). Display-only; never copied into generated files. When omitted, the picker truncates `description` |
| `scope` | ✓ (rules) | `always` · `glob` · `auto` · `manual` (§5.3) |
| `globs` | if `glob`/`auto` | YAML list; `{{src}}` placeholder (`src/` or empty); **no brace patterns** like `{ts,tsx}`; **no commas** |
| `detect.packages` | | Package names that trigger auto-selection; **all** listed packages must be present |
| `detect.files` | | Marker files that trigger auto-selection (e.g., `components.json`); **all** listed files must exist |
| `appliesTo` | | Package → semver range, e.g. `{ next: ">=16.3.0" }`. Ranges for version-split siblings (same `detect.packages` and globs) must not overlap; `check-registry` rejects overlaps. |
| `requires` | | Fragment ids auto-selected alongside this one (with a notice) |
| `conflictsWith` | | Fragment ids that can't be manually selected together (warn + ask) |
| `compatibleWith` | | Framework ids this library supports (wizard filtering) |
| `argumentHint` | workflows | Hint shown after the slash command (e.g. `<feature-name>`) |
| `sources` | ✓ (bundled) | Official documentation URLs the guidance was checked against. Optional for team fragments. |
| `verifiedAt` | ✓ (bundled) | Date (`YYYY-MM-DD`) the content was last verified against `sources`. Optional for team fragments; the six-month freshness warning is skipped for team fragments. |

**Default scope by category:** architecture and language → `always`; framework and library → `glob` or `auto`; workflows have no scope. Team fragments may use `scope: always`; that text counts toward the always-on budget.

**Team fragments** (v0.3): a project may add Markdown under `.agentinit/fragments/<id>.md` (flat layout; `category` comes from frontmatter). They use the same schema and content checks as bundled fragments (with optional `sources` / `verifiedAt`), including workflows (`category: workflow`). A team fragment whose `id` matches a bundled fragment **replaces** it completely (frontmatter and body). A team framework/library fragment **without** `detect` rules is selected automatically (the team put it there on purpose); ones with `detect` follow the same suggestion rules as bundled fragments. `remove <id>` / Customize can still exclude a team id. The manifest records team fragment versions in `fragments` like bundled ones; there is no separate source field — whether an id came from the team folder is derived again on each run. agentinit never writes or deletes team fragment files; `remove --all` keeps `.agentinit/` when `fragments/` (or backups) still hold files. Invalid team fragments are reported with the file path (commands exit `1`; `doctor` uses kind `team-fragment-invalid`, one issue per file under the manifest check group, and other checks still run using only the valid team fragments). Content-check warnings are shown and are not fatal.

**Placeholders** available in fragment bodies and globs: `{{src}}`, `{{pm}}` (package manager), `{{scripts.<name>}}` (full command, e.g. `pnpm test`; `bun run test` for Bun, because `bun test` runs Bun's own test runner), `{{ext}}` (`ts` or `js`), `{{jsxExt}}` (`tsx` or `jsx`) for prose file names in Summary, Map, and directives, and `{{moduleSystem}}` (`ES modules` or `CommonJS`) for JavaScript language rules (§3.3). A line that references a missing script, an unset `{{moduleSystem}}` (greenfield without a bundler), or `{{pm}}` in greenfield mode is dropped, a heading left with no content is dropped too, and ordered lists that lost an item are renumbered (same starting number, no gaps). Unknown placeholders are an error.

**Language-aware globs (plan layer):** fragments keep declaring each TypeScript extension once (`.ts` / `.tsx`). After placeholders render, the plan expands extensions from profile language facts—never from whether `.js` files exist on disk (so `doctor` does not flip when someone adds a `.js` file without `allowJs` changing):
- **JavaScript** (`javascript` / `javascript-jsdoc`): rewrite `.ts` → `.js` and `.tsx` → `.jsx` (replacement; no `.ts` / `.tsx` remain).
- **TypeScript with `allowJs`:** keep each original glob and insert its JavaScript sibling immediately after (deduplicated).
- **TypeScript without `allowJs`:** leave globs unchanged (byte-identical to pre-expansion output).
- Mapping is only `.ts` ↔ `.js` and `.tsx` ↔ `.jsx` (no `.mjs` / `.cjs` / `.mts` / `.cts`; `.tsx` does not also map to `.js`). Targets receive the expanded list and stay unaware of the mapping. Expansion never introduces braces or commas inside a single pattern.

**Per-language Contract examples (plan layer):** non-language rule fragments put TypeScript and JavaScript examples in the same `## Contract` section as sibling fenced blocks (info strings `ts` / `tsx` and `js` / `jsx`). The plan keeps the fence(s) that match the profile language family and drops the other. Shared non-Contract body stays. A directive that applies only to TypeScript ends with `<!-- agentinit:typescript-only -->` (stripped from TypeScript output; the whole line is dropped for JavaScript). Until a JavaScript example is authored, the fragment may carry a fragment-level `<!-- agentinit:typescript-only -->` instead of dual fences; `check-registry` requires both Contract fences or that marker (a JS-only Contract is rejected because TypeScript rendering would drop the only example). Language fragments are single-language and exempt. Output for existing TypeScript projects without `allowJs` stays byte-identical when the TypeScript fence and prose are unchanged.

**Workflows** are always included; there is no per-workflow selection in v0.1.

Example (`registry/frameworks/nextjs-app-router.md`):
````markdown
---
id: nextjs-app-router
name: Next.js App Router 16
category: framework
version: 1.0.0
order: 30
description: React Server Components by default, strict client boundaries, and App Router data conventions.
scope: glob
globs:
  - "{{src}}app/**/*.ts"
  - "{{src}}app/**/*.tsx"
detect:
  packages: ["next"]
appliesTo:
  next: ">=15"
sources:
  - https://nextjs.org/docs/app
verifiedAt: 2026-10-17
---

## Next.js App Router Guardrails

### 1. Server vs. Client Component Boundaries
- **DEFAULT** to React Server Components. NEVER add `'use client'` to a page or layout file.
- **ISOLATE** interactivity: push `'use client'` down to the smallest leaf component.
- **NEVER** import server-only modules or secrets into files marked `'use client'`.

### 2. Data Fetching & Mutations
- **ALWAYS** fetch data in Server Components with `async/await` and shared data-access helpers.
- **NEVER** create internal route handlers (`app/api/*`) only to fetch data for a Server Component.
- **ALWAYS** validate Server Action inputs with Zod before mutating.

## Contract
```tsx
// ✅ Good: server page, client leaf
export default async function Page() {
  const posts = await getPosts();
  return <PostList posts={posts} />; // PostList renders <LikeButton /> ('use client')
}

// ❌ Anti-pattern: whole page forced to the client
'use client';
export default function Page() { /* useEffect(() => fetch('/api/posts')) */ }
```

```jsx
// ✅ Good: server page, client leaf
export default async function Page() {
  const posts = await getPosts();
  return <PostList posts={posts} />; // PostList renders <LikeButton /> ('use client')
}

// ❌ Anti-pattern: whole page forced to the client
'use client';
export default function Page() { /* useEffect(() => fetch('/api/posts')) */ }
```
````

**Budgets:**
- Each **rendered** language variant of a rule fragment ≤ **120 lines** (~800 tokens). Shared prose counts once per variant; dual Contract fences are not both counted in the same variant. `check-registry` applies this after language-example selection.
- The always-on core in `AGENTS.md` should stay ≤ **~1,500 tokens**; the CLI reports the estimate and warns above it.
- Token estimate = `ceil(characters / 4)`; it's a guide, not an exact count.
- Windsurf rule files must stay below **12,000 characters** (enforced by the compiler).
- Antigravity rule files must stay below **24,000 bytes** (UTF-8; enforced by the compiler). Antigravity truncates larger files without warning.

---

## 5. Multi-Agent Compilation Strategy

### 5.1 Layered Output Model
Most agents read `AGENTS.md` **and** their own files. To avoid loading the same rules twice:

1. **Always-on core → `AGENTS.md` only** (except Copilot opt-in inline mode below). Project commands, **Project conventions** (when detection found any; see below), the architecture summary (with a link to `ARCHITECTURE.md`), language rules, and other `scope: always` fragments, sorted by `order`, with a short table of contents. For JavaScript projects, the language rules name the module system (`ES modules` or `CommonJS`) via `{{moduleSystem}}` (§3.3, §4.4); TypeScript language fragments do not.

**Project conventions** (v0.3; rendered from §3.3 detection, not registry fragments):
- **Placement:** immediately after Project commands (omitted entirely when no fact was detected), heading `## Project conventions`, listed in Contents.
- **Wording:** one registry-style directive bullet per detected fact (path aliases / import style, test location, lint and format tools). Lint bullets use the same package-manager command form as Project commands (`pnpm lint`, `npm run lint`, …).
- **Budget:** the section body should stay ≤ **~120 tokens** (`ceil(characters / 4)`); when many path aliases exist, list the first three and say how many more.
2. **Scoped fragments → each tool's native scoped format only.** Never copied into `AGENTS.md`.
3. **Tool entry files reference `AGENTS.md`** instead of duplicating it — except **Copilot inline mode** (`selections.copilotInline: true`): `.github/copilot-instructions.md` then contains the same always-on core as `AGENTS.md` (including Project conventions; not a `project-domain` block), with a one-line note that the content is copied from `AGENTS.md`. The always-on token estimate still measures one agent's load (`AGENTS.md` only); the review card notes when inline mode is on. Exempt from the no-duplication check for that path.
4. **Workflows → each tool's native slash-command format.**

### 5.2 Output Matrix

| Output | Always-on | Scoped rules | Workflows |
| :--- | :--- | :--- | :--- |
| **Shared** | `AGENTS.md` | — | — |
| **Cursor** | reads `AGENTS.md` | `.cursor/rules/agentinit-<id>.mdc` | `.cursor/skills/<id>/SKILL.md` (omitted when Claude Code or Antigravity is also selected) |
| **Claude Code** | `CLAUDE.md` → `@AGENTS.md` | `.claude/rules/agentinit-<id>.md` | `.claude/skills/<id>/SKILL.md` |
| **Windsurf** | reads `AGENTS.md` | `.windsurf/rules/agentinit-<id>.md` | `.devin/skills/<id>/SKILL.md` (omitted when Claude Code or Antigravity is also selected) |
| **GitHub Copilot** | `.github/copilot-instructions.md` → `AGENTS.md` (or inlined core when `copilotInline`) | `.github/instructions/agentinit-<id>.instructions.md` | `.github/skills/<id>/SKILL.md` |
| **Antigravity** | reads `AGENTS.md` | `.agents/rules/agentinit-<id>.md` | `.agents/skills/<id>/SKILL.md` |
| **Architecture** | `ARCHITECTURE.md` (linked from `AGENTS.md`) | — | — |

- **Rule files** use the `agentinit-` prefix and are fully managed.
- **Workflow files** use plain names so commands stay short (`/new-feature`). They are tracked by path and hash in the manifest; an existing file at the same path is a conflict handled by §6.3, never overwritten silently.

### 5.3 Scope Mapping per Agent

| Scope | Cursor | Claude Code | Windsurf | Copilot | Antigravity |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `always` | `AGENTS.md` | `AGENTS.md` (via `@AGENTS.md`) | `AGENTS.md` | `AGENTS.md` (via pointer, or inlined when `copilotInline`) | `AGENTS.md` |
| `glob` | `.mdc` with `globs` | rule with `paths` | `trigger: glob` | `applyTo` and `description` | `trigger: glob` |
| `auto` | `.mdc` with `description`, no `globs` (agent decides) | rule with `paths` (glob fallback) | `trigger: model_decision` | `applyTo` and `description` | `trigger: model_decision` |
| `manual` | `.mdc` with no `globs` or `description` (`@`-mention) | skill with `disable-model-invocation: true` and `triggers: [user]` (`/id`) | `trigger: manual` (`@`-mention) | skill `agentinit-<id>` with `disable-model-invocation: true` (`/agentinit-<id>`) | skill `agentinit-<id>` with `disable-model-invocation: true` and `triggers: [user]` (`/agentinit-<id>`) |

`auto` exists because glob-scoped rules load only when the agent reads a matching file, so they can miss the moment a new file of that kind is created. Description-based activation covers that case where an agent supports it.

### 5.4 Per-Target Formats

Examples below show TypeScript without `allowJs`. A JavaScript profile rewrites those extensions to `.js` / `.jsx`; TypeScript with `allowJs` inserts the JavaScript siblings after each TypeScript pattern (§4.4). Cursor, Windsurf, and Copilot join patterns with commas, so expansion must not introduce braces or commas inside one pattern. Windsurf rule files must stay below 12,000 characters after expansion, and Antigravity rule files below 24,000 bytes.

**Cursor** — `globs` is serialized as a comma-separated string:
```markdown
---
description: React Server Components by default, strict client boundaries, and App Router data conventions.
globs: src/app/**/*.ts,src/app/**/*.tsx
alwaysApply: false
---
```
Workflows are skills (`.cursor/skills/new-feature/SKILL.md`, invoked as `/new-feature`) with `name`, `description`, `argument-hint`, and `disable-model-invocation: true`, so they run only when the user invokes them. Cursor also loads `.claude/skills/` for compatibility and `.agents/skills/` natively; when Claude Code or Antigravity is selected, the Cursor adapter emits no workflow files. With Claude Code and Antigravity both selected, Cursor may list each workflow twice (see Antigravity below).

**Claude Code** — `CLAUDE.md` contains a managed block with `@AGENTS.md` plus Claude-specific notes. Scoped rules:
```markdown
---
paths:
  - "src/app/**/*.ts"
  - "src/app/**/*.tsx"
---
```
Workflows are skills (`.claude/skills/new-feature/SKILL.md`, invoked as `/new-feature`) with `name`, `description`, `argument-hint`, `disable-model-invocation: true`, and `triggers: [user]`, so workflows run only when the user invokes them. Claude Code uses `disable-model-invocation` and ignores unrecognized frontmatter fields. Devin Local imports `.claude/skills/` and Local/CLI docs name `triggers: [user]` for slash-only invocation.

**Windsurf** — root `AGENTS.md` is always-on in Windsurf; scoped rules use triggers:
```markdown
---
trigger: glob
globs: src/app/**/*.ts,src/app/**/*.tsx
---
```
Workflows are skills (`.devin/skills/new-feature/SKILL.md`, invoked as `/new-feature`) with `name`, `description`, `argument-hint`, `disable-model-invocation: true`, and `triggers: [user]`, so they run only when the user invokes them. Devin Local also loads `.claude/skills/` and `.agents/skills/`; when Claude Code or Antigravity is selected, the Windsurf adapter emits no workflow files, and those skills carry the same slash-only keys. Owner decisions (2026-12-16): write `.devin/skills/`; slash-only via both `disable-model-invocation: true` and `triggers: [user]` (Local/CLI docs name `triggers`; Cloud docs honor `disable-model-invocation`); skip when Claude Code is selected; stop writing `.windsurf/workflows/` and remove leftovers on the next `init` or `update`. Verified sources: [Devin Local Customizations](https://docs.devin.ai/desktop/devin-local/customizations), [Skills Overview](https://docs.devin.ai/cli/extensibility/skills/overview), [Configuration Import](https://docs.devin.ai/cli/reference/configuration/read-config-from), [Cascade (legacy)](https://docs.devin.ai/desktop/cascade). Copilot writes `.github/skills/` (T95). Devin CLI also loads that folder, so selecting Windsurf with Copilot and without Claude Code may list each workflow twice until Windsurf skips skills when Copilot is selected.

**Antigravity** — root `AGENTS.md` is always-on in Antigravity (App, IDE extensions, and the `agy` CLI all read the same project files), so `always` fragments produce no Antigravity file. Scoped rules use the Windsurf trigger format in `.agents/rules/agentinit-<id>.md`:
```markdown
---
trigger: glob
globs: src/app/**/*.ts,src/app/**/*.tsx
---
```
`auto` fragments use `trigger: model_decision` with `description`. Every file carries a known `trigger`, because Antigravity silently discards a rule without one. `globs` is one comma-separated string, written relative to the repository root as fragments declare it, and double-quoted when it starts with `*`. `manual` fragments and workflows produce no rule files: the Antigravity CLI cannot mention rules, so they become skills. Workflows are `.agents/skills/new-feature/SKILL.md` (invoked as `/new-feature`) and manuals are `.agents/skills/agentinit-<id>/SKILL.md` (`/agentinit-<id>`), with `name` matching the folder, `description`, optional `argument-hint`, `disable-model-invocation: true`, and `triggers: [user]`. Antigravity ignores the last two and has no user-only skill option, so it may start a skill on its own; workflow descriptions start with "Run only when the user asks." to discourage that. Cursor, Devin Local, and Copilot CLI also read `.agents/skills/` and honor those keys. A workflow id `agentinit-<id>` together with a manual fragment `<id>` is a plan error. Because Cursor and Devin Local read `.agents/skills/`, the Cursor and Windsurf adapters write no workflow skills when Antigravity is selected. Claude Code reads only `.claude/skills/` and VS Code Copilot only `.github/skills/`, so those stay; with Claude Code and Antigravity both selected, Cursor and Devin Local may list each workflow twice, and Copilot CLI may list it up to three times (`docs/compatibility.md`). Owner decisions for skills (2026-12-22): workflows are skills, accepting unprompted starts; Windsurf and Cursor skip their skill folders when Antigravity is selected and the remaining duplicates are documented; frontmatter as above with the description prefix; manual fragments as `agentinit-<id>` skills. Source: [Skills](https://antigravity.google/docs/skills.md), [Workflows to skills](https://antigravity.google/docs/migration/workflows-to-skills.md). Owner decisions (2026-12-22): id `antigravity`, label "Antigravity"; preselected only when `.agents/rules/`, `.agents/workflows/`, or a legacy `.agent/` folder exists (`.agents/skills/` alone is not a signal), so `--yes` on a project without those folders keeps the previous four agents and byte-identical output; globs as fragments declare them (hand-check in the App or IDE waived by the owner, 2026-12-23); manual fragments as skills, not `trigger: manual` rules; a rule file of 24,000 UTF-8 bytes or more is a plan error. Verified sources: [Rules](https://antigravity.google/docs/rules.md), [Customization discovery](https://antigravity.google/docs/customization-discovery.md), [Claude Code migration](https://antigravity.google/docs/migration/claude-code.md).

**GitHub Copilot** — By default `.github/copilot-instructions.md` contains a managed block pointing to `AGENTS.md`. With opt-in inline mode (`--copilot-inline` or *Customize*), that block instead holds the same always-on core as `AGENTS.md` (for surfaces that ignore `AGENTS.md`; see §13 and `docs/compatibility.md`). Scoped rules carry `description` and one quoted `applyTo` string. VS Code loads a file when `description` matches the task, and when `applyTo` matches a file being created or edited. GitHub.com path-specific instructions read `applyTo`. An `auto` rule whose globs do not render still writes `description` and omits `applyTo`. A `glob` rule with no rendered patterns is omitted. Workflows and manual fragments are skills (`.github/skills/new-feature/SKILL.md`, invoked as `/new-feature`; manuals as `/agentinit-<id>`) with `name`, `description`, optional `argument-hint`, and `disable-model-invocation: true`, so they run only when the user invokes them. `name` matches the folder and stays within 64 characters. Copilot always writes `.github/skills/` even when Claude Code is selected: VS Code Copilot's documented native folder is `.github/skills/`, and a missing slash command is worse than a possible duplicate listing on surfaces that also load `.claude/skills/`. A workflow id `agentinit-<id>` together with a manual fragment `<id>` is a plan error: both would write `.github/skills/agentinit-<id>/SKILL.md`. Owner decisions (2026-12-17): write `.github/skills/`; slash-only via `disable-model-invocation: true`; move manuals to skills; always write the Copilot skill folder; stop writing `.github/prompts/` and remove leftovers on the next `init` or `update`. Verified sources: [Prompt files](https://code.visualstudio.com/docs/agent-customization/prompt-files), [Migrate customizations](https://code.visualstudio.com/docs/agent-customization/migrate-customizations), [Agent Skills reference](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference), [Use Agent Skills in VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills), [GitHub agent skills](https://docs.github.com/en/copilot/concepts/customizations/agent-skills), [Copilot CLI skills](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills), [cloud agent skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills).
```markdown
---
description: React Server Components by default, strict client boundaries, and App Router data conventions.
applyTo: "src/app/**/*.ts,src/app/**/*.tsx"
---
```

**`ARCHITECTURE.md`** — **descriptive**: it documents the layout that exists today (detected folders mapped onto the chosen architecture's vocabulary), what belongs where, allowed dependency directions, and naming conventions. Target conventions are stated as rules for **new** code; it never instructs agents to move or restructure existing files unless the user asks. In greenfield mode it describes the planned layout.

**Minimum agent versions** that load each output (rules, workflows, `AGENTS.md`) are listed with their sources in `docs/compatibility.md`, summarized in the README, and re-verified at every release; older versions silently ignore newer formats.

### 5.5 Workflow Specifications
Every workflow fragment has the sections **Purpose**, **Input**, **Steps**, **Output**, and **Guardrails**, and references project commands through placeholders (e.g. `{{scripts.test}}`).

By default agentinit writes every bundled workflow for every selected agent. Teams that do not want slash-command files can pass `--no-workflows` (or answer *No* in *Customize*), which sets `selections.workflows: false` and omits workflow `FileOp`s. Re-runs keep that setting. Next steps do not suggest `/new-feature` when workflows are off.

| Workflow | Input | Steps | Output |
| :--- | :--- | :--- | :--- |
| `/new-feature` | `<feature-name>` + description | Read `AGENTS.md` and `ARCHITECTURE.md` → propose a file plan (paths, responsibilities) and **wait for confirmation** → implement following active rules → add tests if a test library is selected → run typecheck, lint, and tests | Summary of files created, decisions, and check results |
| `/review-arch` | optional `[path]` (default: uncommitted changes) | Read `ARCHITECTURE.md` and active rules → check boundaries, dependency directions, naming, and rule violations | Findings grouped by severity with `file:line` and a suggested fix. **Read-only.** |
| `/refactor` | `<target>` + goal | Confirm tests cover the target (write characterization tests first if not) → refactor in small steps → run checks after each step | Summary of changes; behavior and public API unchanged unless requested |
| `/write-tests` | `<target>` | Detect the test library from active rules → cover the happy path, edge cases, and error paths → never mock the unit under test → run tests | Tests written and their results |
| `/agentinit-customize` | none | Read `AGENTS.md` and `ARCHITECTURE.md` → ask up to ~8 domain questions one at a time → draft a ≤~300-token `project-domain` block (`ALWAYS` / `NEVER` / `PREFER`) and **wait for approval** → write only between those markers (creating them at the end of `AGENTS.md` when absent) | Whether the block was created or updated; skipped questions |

Owner decisions for `/agentinit-customize` (2026-12-08): id and slash name `agentinit-customize` (avoids clashing with a team's `/customize`); interview capped at about eight questions then a draft for approval; output budget about 300 tokens in the same directive style as registry fragments. No secrets, credentials, or customer data in the block.

---

## 6. Safe Writes & Lifecycle

### 6.1 Managed Blocks
Shared files (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `ARCHITECTURE.md`) contain AgentInit content only inside markers:
```markdown
<!-- agentinit:begin id=core -->
...generated content...
<!-- agentinit:end id=core -->
```
Adopting or updating a block leaves every byte outside the markers unchanged. Backup & replace (§6.3) copies the original file to backups, then writes a fresh file; skipped or unchanged blocks from that file are kept, and so is every **user-owned** block (below). Whole-line markers inside a CommonMark fenced code block (`` ``` `` or `~~~`, three or more characters) are documentation and are ignored when finding blocks, so a user can document agentinit markers in `AGENTS.md` without breaking parse. Writing a managed block still refuses inner content that contains a real marker line. When adopting `AGENTS.md` or `ARCHITECTURE.md` whose content **outside** the managed block already has an ATX H1 (`# …`, outside fenced code), the managed block omits its own H1 so the file keeps a single top-level heading. New files, and adopted files with no outside H1, still get the H1 inside the block. The "has H1" fact is measured on outside content only, so the block's own H1 never flips the choice on a re-run.

**User-owned blocks (from 0.3):** `project-domain` is a managed block id whose content belongs to the user. Agentinit never creates it; the `/agentinit-customize` workflow (or a person) adds the markers in `AGENTS.md`. Regenerating `core` leaves a `project-domain` block byte-for-byte unchanged wherever it sits in that file. The block is never hashed in the manifest; a hand-edited `AGENTS.md#project-domain` key is ignored. Its tokens count toward the always-on estimate (§4.4); over budget raises the existing `always-on-tokens` warning and names the domain block.

### 6.2 Manifest (`.agentinit/manifest.json`, committed)
```json
{
  "cliVersion": "0.1.0",
  "mode": "existing",
  "selections": {
    "language": "typescript-strict",
    "frameworks": ["nextjs-app-router"],
    "libraries": ["tailwind", "zustand"],
    "architecture": "feature-based",
    "agents": ["cursor", "claude", "windsurf", "copilot"],
    "excluded": [],
    "workflows": true,
    "copilotInline": false
  },
  "fragments": { "nextjs-app-router": "1.0.0", "zustand": "1.0.0" },
  "files": {
    ".cursor/rules/agentinit-zustand.mdc": { "sha256": "…" },
    ".claude/skills/new-feature/SKILL.md": { "sha256": "…" },
    "AGENTS.md#core": { "sha256": "…" }
  }
}
```
- `selections.excluded` is a sorted list of unique kebab-case fragment ids the team intentionally left out of detection. Older manifests without the field still parse; the next write always includes `"excluded": []` (or the saved ids).
- `selections.workflows` is a boolean (default `true`) controlling whether slash-command workflow files are planned. Older manifests without the field still parse; the next write always includes `"workflows": true` (or the saved value).
- `selections.copilotInline` is a boolean (default `false`) controlling whether `.github/copilot-instructions.md` inlines the always-on core instead of a pointer. Older manifests without the field still parse; the next write always includes `"copilotInline": false` (or the saved value).
- `selections.agents` is a closed list of `cursor`, `claude`, `windsurf`, `copilot`, and (from 0.4) `antigravity`. Adding a value is a minor release: an older CLI that reads `antigravity` from a newer manifest gets the upgrade message (§3.4).
- Hashes are computed on content with line endings normalized to LF, so Git's `autocrlf` doesn't make files look edited.
- Manifest `files` keys are limited to agentinit-owned paths (the outputs in §5.2); a key for any other path is rejected. User-owned block keys (`AGENTS.md#project-domain`, §6.1) are never written; a hand-edited key is ignored on read.
- **Forward compatibility (from 0.1.1):** unknown keys at the top level, in `selections`, and in each file entry are ignored for validation and preserved on rewrite (appended after known keys, values kept). Manifest changes in 0.x are additive and optional only. 0.1.0 readers remain strict and reject unknown keys; keep the strict window short by shipping tolerant readers promptly.
- **Closed-field values (from 0.1.2):** a new value in a closed manifest field (`language`, `agents`, `mode`) needs a minor release. Older readers that fail the schema but see a newer valid `cliVersion` answer with the upgrade message (§3.4), not a corrupt-file recover hint. From 0.2.0, `selections.language` may also be `javascript` or `javascript-jsdoc` (closed set; not arbitrary registry ids).
- Hash matches → safe to regenerate silently.
- Hash differs (user edited) → show the diff and ask; with `--yes`, skip and report. Exception: a stale hand-edited `.cursor/commands/*.md` leftover from 0.1.0, a stale hand-edited `.windsurf/workflows/*.md` leftover, or a stale hand-edited `.github/prompts/*.prompt.md` leftover, is backed up and removed even with `--yes` (see §6.3), so the old slash file is not listed beside the new skill.

### 6.3 Conflicts With Existing Files
For each existing file AgentInit wants to write that it doesn't already own:
- **Adopt** — keep the user's content and add the managed block (shared files only; the `--yes` default for them). For `AGENTS.md` / `ARCHITECTURE.md` that already have an outside ATX H1, the block omits its H1 (§6.1).
- **Backup & replace** — back up (§6.4), then write a fresh file. For a managed block, the file contains that block plus any skipped or unchanged blocks from the original.
- **Skip** — leave the file untouched (the `--yes` default for non-shared files, including same-named workflows).

Nothing is destroyed unless the user chooses it or passes `--force`, except a stale hand-edited `.cursor/commands/*.md` leftover from 0.1.0, a stale hand-edited `.windsurf/workflows/*.md` leftover, or a stale hand-edited `.github/prompts/*.prompt.md` leftover: those paths are no longer generated, and leaving them would keep a second slash entry (Cursor), a Cascade file Devin Local does not load, or a prompt file Copilot harness sessions do not load, so init backs them up and removes them (interactive default and `--yes`). Legacy `.cursorrules` and `.windsurfrules` are never modified; the CLI warns that they still load alongside the new rules, once per run.

The conflict prompt names the file by its path. For an unmanaged shared file that needs a managed block: "`CLAUDE.md` already exists and has no agentinit section yet." For an unmanaged non-shared file: "`.cursor/skills/new-feature/SKILL.md` already exists and agentinit didn't create it." Edited managed content uses "the agentinit section of `CLAUDE.md`" (never a block id). The prompt shows only the diff hunks, without `Index:`, `===`, `---`, or `+++` header lines. On a TTY, added lines are green, removed lines red, and hunk headers gray. The product is written "agentinit" in every message.

### 6.4 Write Guarantees
- All files are written to a temp path and renamed (atomic); Ctrl-C leaves no partial output.
- Backups go to `.agentinit/backups/<timestamp>-<suffix>/<original-path>`, where `<timestamp>` is the injected clock (UTC, millisecond precision, Windows-safe) and `<suffix>` is four random hex characters so two applies in the same millisecond do not share a folder. AgentInit writes `.agentinit/.gitignore` containing `backups/`, so backups are never committed and the user's `.gitignore` is untouched.
- Globs always use forward slashes; existing line endings (LF/CRLF) are preserved when merging.
- Permission errors produce a readable message, not a stack trace.

### 6.5 `doctor` (v0.1, read-only)
Compares the manifest, the current project, and the files on disk. Never writes. Each issue has a severity. Exits `2` only when at least one **error** is found, so warnings do not fail CI — unless `--strict` is passed, in which case warnings also exit `2` and make `--json` `ok` false (each issue's `severity` field stays as reported):

| Severity | Exit | Kinds |
| :--- | :---: | :--- |
| **error** | `2` | `not-initialized`, `manifest-invalid`, `team-fragment-invalid`, `missing` (when CLI versions match, or the path / `path#block` is in `manifest.files`), `edited`, `outdated`, `unmanaged`, `stale` (except leftover `.windsurf/workflows/` and `.github/prompts/` when CLI versions differ), `unselected` (when CLI versions match), `language-changed`, `package-removed`, `unsupported-version` |
| **warning** | `0` (or `2` with `--strict`) | `rules-update`, `fragment-update`, `missing` (when CLI versions differ and the path / `path#block` is not in `manifest.files`), `unselected` (when CLI versions differ), `stale` leftover `.windsurf/workflows/` and `.github/prompts/` (when CLI versions differ), `legacy-file`, `always-on-tokens` |

Checks:
- No manifest found (suggests `init`).
- Manifest present but unreadable or invalid JSON/schema (`manifest-invalid`); later checks are skipped. The fix is to repair or delete `.agentinit/manifest.json` and re-run `init`. `init` and `remove` still exit `1` on the same corrupt file.
- **Exception (from 0.1.2):** when the file is valid JSON, fails the schema, and `cliVersion` is valid semver newer than the running CLI, `doctor` still reports `manifest-invalid` as an **error** (exit `2`) — it cannot run other checks, so exit `0` would be a false pass — but the message is *".agentinit/manifest.json was written by a newer agentinit (\<version\)."* and the fix is *"Run doctor with `@agentinit/cli@\<version\>` or newer."* The version notice is included in `--json` notices. This is the only case where `doctor` treats a version mismatch as blocking.
- A managed file or block is missing, or was edited by hand. `missing` is an **error** when CLI versions match, or when the path (or `path#block`) is already in `manifest.files` — a recorded output that was deleted must still fail CI. When CLI versions differ and the path was never recorded, `missing` is a **warning** so a newer CLI's new output does not fail unpinned CI until someone re-runs `init`. When the running CLI is older than the manifest, the fix asks to run doctor with the manifest version or newer (same directional split as `rules-update` / `unselected`); when the running CLI is newer (or either version is not valid semver), the message is *"<path> is new in agentinit \<running\> and hasn't been generated yet."* and the fix is `npx @agentinit/cli@<running> init`. The `edited` fix depends on the output kind: for a managed block, move text outside the agentinit markers in that file and re-run `init`; for a rule file, re-run `init` and choose Backup & replace, or exclude the fragment under Customize; for a workflow file, re-run `init` and choose Backup & replace, or pass `--no-workflows`. User-owned blocks (§6.1) are never reported as `missing`, `edited`, or `outdated`; duplicate or unbalanced markers still fail with the usual marker-parse error.
- An owned, unedited file whose content differs from what this CLI would generate is `outdated` (error) when `manifest.cliVersion` matches the running CLI, and `rules-update` (warning) when the versions differ — so a newer release that changes rule text does not fail unpinned CI. While the versions differ, doctor cannot tell a rule-text change from a project change that alters generated text; both are warnings until someone re-runs `init` with the current CLI.
- A selected fragment whose version in the current registry differs from `manifest.fragments` is `fragment-update` (warning), one issue per changed id (e.g. `zustand 1.0.0 → 1.1.0`), with fix `npx @agentinit/cli update`. Added and removed ids are covered by `unselected` / `stale`, not this kind. Kept alongside `rules-update`: that kind is about file text; this kind is about rule versions (owner, 2026-12-12). `--strict` fails it like any other warning.
- A detected package has a matching fragment that isn't selected and isn't in `selections.excluded`: `unselected` is an **error** when CLI versions match, and a **warning** when they differ — so new coverage from a newer CLI does not fail unpinned CI until someone re-runs `init` (or excludes the fragment under Customize). When the running CLI is older than the manifest, the fix asks to run doctor with the manifest version or newer (same directional split as `rules-update`); when the running CLI is newer (or either version is not valid semver), the fix is `npx @agentinit/cli@<running> init`.
- **Language family drift (from 0.2):** the project moved between JavaScript and TypeScript (`language-changed`, error). Strictness and JSDoc preference flips within a family are not an issue. Fix: re-run `init` (with `--yes`, that switches to the detected family default and regenerates).
- A selected fragment's package was removed, or its version left the `appliesTo` range.
- The always-on core is over budget (warning). When a `project-domain` block contributed to the estimate, the message names that block.
- Legacy rule files (`.cursorrules`, `.windsurfrules`) are still present (warning).

Each issue includes the command that fixes it (usually re-running `init`). `--json` emits a machine-readable report with `severity` on every issue; `ok` is `true` when there are no errors (warnings may still be listed), or — with `--strict` — when there are no issues at all. On a TTY, the report lists every check above with a pass, warning, or fail icon, and the summary line counts errors and warnings separately.

**`--format github` (v0.3).** Prints one GitHub Actions workflow command per issue to stdout (`::error` / `::warning`), with `file=` from the issue path without `#blockId` when present, `title=agentinit <kind>`, and a message that includes the fix. Then prints the normal plain-text summary so the job log stays readable. Cannot be combined with `--json` (exit `1`). The format is explicit — `GITHUB_ACTIONS` does not switch it automatically. Unknown `--format` values suggest the closest match (same pattern as `--agents` / `--category`).

**Flag errors.** An unknown `--agents` value, `--category` name, or `doctor --format` value suggests the closest valid value (for example, *Unknown agent "cursr". Did you mean "cursor"?*).

### 6.6 Lifecycle Commands
**v0.1**
- **`remove --all`:** deletes every AgentInit-owned file and unedited managed block. User-owned blocks (§6.1) and their content are kept; only agentinit-owned blocks (for example `core`) are removed from the shared file. Edited files and blocks: interactive mode asks *Keep* (default) or *Delete after backup*; `--yes` keeps them and reports them; `--force` backs them up and deletes them. Then deletes the manifest and `.agentinit/.gitignore`. If `.agentinit/backups/` is not empty, it is kept and its path is printed; otherwise `.agentinit/` is removed. Supports `--dry-run` and `--json`. After a managed block is removed, a shared file that contains only whitespace is deleted (a file that still holds a user-owned block is kept). Same CLI-version guard as §3.4: an older major/minor exits `1` unless `--force`; a patch-only lag or invalid `cliVersion` only warns. An unreadable newer manifest (schema failure with a newer valid `cliVersion`) also exits `1` with the upgrade message; `--force` does not override. `doctor` never blocks on version alone — it only warns (and still applies §6.5 content checks) — except the unreadable-newer case in §6.5.

**v0.3**
- **`add <id...>` / `remove <id...>`:** update selections in the manifest and regenerate affected files. Unknown ids get fuzzy suggestions. `add` of a fragment whose package version is outside its `appliesTo` range exits `1` and shows the supported range unless `--force` is passed; with `--force` it is written, and `doctor` reports `unsupported-version` for it until the package is upgraded (owner, 2026-11-30). `add` rejects language, architecture, and workflow ids (hint to run `init` / Change setup, or turn workflows on without `--no-workflows`). A library whose detect package is not in `package.json` exits `1` with *"<package> is not installed"* unless `--force`. When an added fragment `requires` another id that is not selected, both are added and the report says so. An id already selected is reported and is not an error. Adding a fragment that `conflictsWith` a selected one exits `1` and names both. An id in `excluded` is removed from `excluded` when added. `remove <id...>` drops the id from `frameworks` / `libraries` and adds it to `excluded` so `init` and `doctor` respect the opt-out; `add` reverses both (owner, 2026-12-03). Edited outputs use the same keep / backup-and-delete rules as `remove --all` (§6.6); the shared sync core never prompts, so interactive Keep/Delete applies on `remove --all`, while `remove <id>` with `--yes` keeps and reports and with `--force` backs up and deletes (same as `add` / `update`). Removing an id that another selected fragment still `requires` exits `1` and names the dependents, unless those dependents are removed in the same command. `remove` also rejects language, architecture, and workflow ids with the same hints as `add`. An id that is not selected is reported and is not an error. `remove --all` with fragment ids (or neither ids nor `--all`) exits `1`. Supports `--dry-run`, `--json`, and `--yes`. Shared non-interactive re-sync keeps sticky saved frameworks/libraries (§3.4) so `--force` adds survive a later `update`.
- **`update`:** non-interactive re-sync (equivalent to `init --yes` with a manifest) that also lists fragment version changes since the last run. Without a manifest it exits `1` with *"Not initialized."* and the `init` hint (same as `remove`). It never prompts, even on a TTY: edited files are skipped and reported (as with `--yes`); `--force` keeps its backup-and-replace meaning. TTY output adds a "Rule updates" list after the usual grouped report (one line per change, e.g. `zustand 1.0.0 → 1.1.0`, plus `added` / `removed` for ids that enter or leave the resolved set); the list is omitted when empty, and an up-to-date project with no version changes prints "Already up to date". `--json` includes a `fragmentChanges` array of `{ id, from, to }` (`from` or `to` is `null` for added / removed). Supports `--dry-run` and `--json`.

---

## 7. Phased Roadmap

### v0.1 — TypeScript web, every major agent (~5 weeks)

**M1 — Foundation (2 days)**
- [ ] `tsconfig.json` (strict), `tsdown.config.ts`, ESLint, Vitest, changesets, MIT `LICENSE`, `CODEOWNERS`, CI workflow.
- [ ] CLI skeleton with `cac`: `init`, `list`, `doctor`, global flags, exit codes, non-TTY handling.

**M2 — Registry (8 days)**
- [ ] zod schema, loader, resolver (compatibility, `appliesTo`, requires/conflicts), placeholders.
- [ ] `scripts/check-registry.ts` for CI: schema, 120-line budget, required sections, no brace globs, `verifiedAt` older than 6 months warns.
- [ ] Author and verify fragments against official docs: 5 architectures, 2 languages, 7 frameworks, 7 libraries, 4 workflows (§4.2, §5.5).

**M3 — Detection (3 days)**
- [ ] TypeScript gate, packages and versions, marker files, package manager, scripts, tsconfig (JSONC + extends).
- [ ] Layout and architecture inference with confidence; existing agent files; monorepo and git-root handling.
- [ ] Greenfield wizard and existing-project summary confirmation.

**M4 — Targets (4 days)**
- [ ] `AGENTS.md`, Cursor, Claude Code, Windsurf, GitHub Copilot, and `ARCHITECTURE.md` adapters with the scope mapping in §5.3.
- [ ] Token estimate and budget warnings.

**M5 — Safe IO & Doctor (3 days)**
- [ ] Managed blocks, manifest with normalized hashes, conflict prompts, diff preview, atomic writes, backups.
- [ ] Idempotent re-run (§3.4) and `doctor` (§6.5).
- [ ] `remove --all` (§6.6) and `--no-workflows` (§3.1, §5.5).

**M6 — Quality & Launch (4 days)**
- [ ] Snapshot tests per target over fixtures (§8); CI on Ubuntu, macOS, and Windows.
- [ ] Packed-tarball smoke test (`npm pack` → install → run).
- [ ] Rule-effectiveness check (§8.3) passes.
- [ ] `README.md` (demo GIF, generated tree, token report, minimum agent versions) and `CONTRIBUTING.md`.
- [ ] `.github/workflows/release.yml`: changesets release PRs, publish with provenance via npm Trusted Publishing (OIDC).
- [ ] Dogfood: run `agentinit init` on this repository (hand-written content stays outside managed blocks) and run `agentinit doctor` in CI.
- [ ] Publish `@agentinit/cli@0.1.0`.

The order of v0.2 and later was changed by the owner on 2026-11-12: JavaScript support moved from v0.4+ to v0.2, and lifecycle, breadth, and frameworks in other languages each moved one release later. On 2026-12-22 the owner split breadth into v0.4 (coverage and Antigravity) and v0.5 (monorepos), so frameworks in other languages moved to v0.6+. Item-level plans are in [`docs/tasks/backlog.md`](tasks/backlog.md).

### v0.2 — JavaScript and older stacks
Item-level tasks are T59–T76 in [`docs/tasks/README.md`](tasks/README.md). Owner decisions on 2026-11-13. Shipped for `@agentinit/cli@0.2.0` (gate: [`docs/release-checklist.md`](release-checklist.md) §0.2.0; JS eval go in [`docs/evals/results-v0.2.md`](evals/results-v0.2.md)):
- [x] **Two JavaScript language ids**, mirroring TypeScript: `javascript` (no JSDoc rules) and `javascript-jsdoc` (JSDoc type rules for `checkJs`), suggested when `checkJs` is on. Published ids are never renamed.
- [x] Language detection replaces the TypeScript gate; scoped globs follow the project's language via plan-layer extension mapping (§4.4); each non-language rule fragment carries a JavaScript Contract example beside the TypeScript one (or an explicit TypeScript-only marker).
- [x] **Language family drift:** `init` and `doctor` report when the project moves between JavaScript and TypeScript (strictness / JSDoc stay preferences).
- [x] **Module system** (slice of later project-conventions work; shipped in T69): a JavaScript project's language rules state CommonJS or ES modules (bundler frameworks count as ESM).
- [x] **Version-aware `unselected` in `doctor`:** a matching fragment that isn't selected is a warning when the manifest was written by a different CLI version, so new coverage does not fail unpinned CI.
- [x] Older majors: React 18 / Vite 5, Zustand 4, Vitest 2.
- [x] Work lands on a `release/0.2` branch that merges to `main` once for `0.2.0`.

### v0.3 — Lifecycle and customization
Item-level tasks are T77–T95 in [`docs/tasks/README.md`](tasks/README.md); work lands on a `release/0.3` branch that merges to `main` once for `0.3.0`. Scope and decisions by the owner on 2026-11-30:
- [x] `add`, `remove <id...>`, `update` (§6.6), sharing one non-interactive sync path with `init --yes`.
- [x] Team fragments in `.agentinit/fragments/*.md` (flat; category from frontmatter), validated with the registry schema (`sources` / `verifiedAt` optional; freshness skipped) and compiled to every target alongside registry fragments, including workflows. `scope: always` is allowed and counts toward the always-on budget. A team fragment with the same `id` as a bundled fragment **replaces** it. Invalid files fail commands with the path; `doctor` reports `team-fragment-invalid` (T82).
- [x] `/agentinit-customize` workflow (Pillar 5) writing into a user-owned `project-domain` block that `doctor` never reports as edited.
- [x] **Project conventions** (new for 0.3): path aliases, test location, lint and format tools, and import style, found by static analysis and rendered as a short always-on section of `AGENTS.md`.
- [x] **`doctor` for CI** (new for 0.3): GitHub annotations (`--format github`), `--strict` (warnings fail), and a warning when fragment versions changed since the manifest was written. SARIF and a separate GitHub Action are not planned.
- [x] Opt-in inline mode for Copilot surfaces that ignore `AGENTS.md`.
- [x] Unpinned CI keeps passing on upgrade: an output that is new in a newer CLI is a `missing` **warning** while CLI versions differ (§6.5).
- [x] Windsurf and Copilot workflows ship as skills (`.devin/skills/`, `.github/skills/`); leftover Cascade workflows and Local-only prompt files are cleaned up on re-run (T94, T95).

### v0.4 — Coverage and Antigravity
Item-level tasks are T104–T123 in [`docs/tasks/README.md`](tasks/README.md); work lands on a `release/0.4` branch that merges to `main` once for `0.4.0`. Scope and decisions by the owner on 2026-12-22, including the split of the original breadth release into v0.4 and v0.5:
- [ ] **Coverage** — libraries: Jest, Tailwind CSS v3, Zod, Vite, Prisma, Drizzle, Redux Toolkit, tRPC. Frameworks: NestJS, Hono, Vue.js (with Vite), Angular, Svelte and SvelteKit, Astro. Component-file frameworks (`.vue`, `.svelte`, `.astro`, Angular templates) get registry and detection support first. Version ranges follow §9.
- [ ] **Antigravity target** (the only new agent in 0.4; covers the Antigravity App, IDE extensions, and CLI):
  - No entry file: Antigravity reads the root `AGENTS.md` natively.
  - Scoped rules are native rule files in `.agents/rules/agentinit-<id>.md` with `trigger: glob` / `globs` or `trigger: model_decision` / `description` (the same format as Windsurf).
  - Workflows and manual fragments are skills in `.agents/skills/`. Antigravity has no user-only option for skills, so it may start one on its own.
  - Antigravity is preselected only when Antigravity files (`.agents/rules/`, `.agents/workflows/`, or a legacy `.agent/` folder) exist.
- [ ] Unpinned CI keeps passing on upgrade: new coverage and new outputs are **warnings** while CLI versions differ (§6.5).

Not in 0.4: monorepo support (v0.5), other targets (Zed, Cline / Roo, Kiro, Junie), Nuxt, Expo / React Native, React Router v7, and opt-in folder scaffolding (backlog).

**Antigravity** (vendor docs, checked 2026-12-22; re-verified per task): Antigravity replaced Gemini CLI for free and Google AI Pro / Ultra users on 2026-06-18. Rule files without valid `trigger` frontmatter are silently dropped, and files over 24,000 bytes are truncated.

### v0.5 — Monorepos
Item-level tasks are T96–T103, T124, and T125 in [`docs/tasks/README.md`](tasks/README.md); work lands on a `release/0.5` branch, cut from `main` after `0.4.0` is published, that merges to `main` once for `0.5.0`. Scope and decisions by the owner on 2026-12-22:
- [ ] **Monorepo support** — nested core + root rules. At a monorepo root, agentinit discovers the workspace packages and detects each one. The root `AGENTS.md` holds repository-wide content and a Packages table, and each package gets its own `AGENTS.md`. Each package also gets a `CLAUDE.md` that imports it (Claude Code skips nested `AGENTS.md` when a root `CLAUDE.md` exists). Scoped rules and workflows are written once at the root, with globs prefixed by the package path (`{{pkg}}`). One manifest at the root records each package's selections. Running inside a single package keeps working.
- [ ] Unpinned CI keeps passing on upgrade: for single-package projects, outputs new in 0.5 are **warnings** while CLI versions differ (§6.5).

**Agent behavior behind the monorepo design** (vendor docs, checked 2026-12-21; re-verified per task):
- Nested `AGENTS.md`:
  - Cursor, Devin Local / Windsurf, Copilot cloud agent, and Copilot CLI load it when working in that folder.
  - VS Code's Local harness reads it only with the experimental `chat.useNestedAgentsMdFiles` setting.
  - Claude Code reads `AGENTS.md` only when there is no `CLAUDE.md`. A nested `CLAUDE.md` loads on demand, and its imports resolve relative to that file.
- Globs in root-level rule files are relative to the repository root in Claude Code (`paths`) and VS Code Copilot (`applyTo`). The Cursor and GitHub Copilot examples imply the same base; Devin / Windsurf does not document one.
- Nested rule and skill folders are documented for only some agents, so they are not used.
- Antigravity reads `AGENTS.md` and `.agents/` in the workspace folder and each parent up to the repository root, but not in subfolders, so a package's `AGENTS.md` loads only when that package is the open workspace (checked 2026-12-22).

### v0.6+ — Frameworks beyond JavaScript and TypeScript
- Frameworks in Python (`pyproject.toml`), PHP (`composer.json`), Java (`pom.xml`, `build.gradle`), Go (`go.mod`), and Dart (`pubspec.yaml`, Flutter). Support is per framework, not per language: each is a framework fragment, added one at a time and ordered by demand. A language fragment is optional for these projects, and a project with no supported framework exits `1` with a link to request one.
- Opt-in remote registries (`--registry <git-url>`, pinned to a commit and recorded in the manifest).

---

## 8. Quality Strategy

### 8.1 v0.1 Acceptance Criteria
Each criterion is covered by an automated test unless marked *(manual)*.

**Detection & gating**
- A JavaScript-only project exits `0` with `--yes`, selects `javascript` (or `javascript-jsdoc` when `checkJs` is on), and writes files.
- A monorepo root exits `1` with instructions; running inside a workspace package works.
- Versions are resolved from `node_modules` first; a `workspace:*` or `catalog:` specifier never crashes detection.
- A `tsconfig.json` with comments, trailing commas, and `extends` is parsed correctly.
- A project with both `app/` and `pages/` gets both Next.js fragments.
- A TypeScript project with no supported framework (e.g., a CLI) gets base rules and a notice, and exits `0` with `--yes`.
- An unsupported version (e.g., Tailwind v3) is skipped with a notice.

**Output**
- No rule text appears in more than one generated file (excluding pointers and imports).
- Every generated Cursor, Claude, Windsurf, and Copilot file matches its format in §5.4 and the scope mapping in §5.3.
- Globs resolve correctly for `src/` and root layouts and always use forward slashes.
- A JavaScript profile rewrites scoped `.ts` / `.tsx` globs to `.js` / `.jsx`; TypeScript without `allowJs` keeps TypeScript-only globs; TypeScript with `allowJs` includes both. Expansion keys off profile `allowJs`, not `.js` file presence.
- Expanded library globs (widest case: `jest` + `allowJs`) keep Cursor, Windsurf, and Copilot joined-string rule files under Windsurf's 12,000-character limit.
- `AGENTS.md` lists only scripts that exist, using the detected package manager.

**Safety**
- Content outside managed blocks is byte-for-byte unchanged after `init`.
- Re-running `init` with no project changes writes nothing and prints "Already up to date."
- A hand-edited managed block is never overwritten with `--yes`.
- An existing same-named workflow file is never overwritten without confirmation or `--force`.
- Interrupting `init` (SIGINT) leaves no partial files.
- `--dry-run` writes nothing, including the manifest.

**Doctor**
- Exits `0` on a freshly initialized project and `2` after adding a supported package to `package.json`.
- Never modifies any file.

**Experience**
- *(manual)* Time from `npx @agentinit/cli` to written files on an existing project is under 60 seconds, excluding download time.

### 8.2 Fixture Repositories
`tests/fixtures/`, each minimal but realistic. Full generated trees, covering every target, are snapshotted for `next15-src`, `vite-react`, `express-ts`, and `next15-src-js` under `tests/__snapshots__/e2e/`.

`next15-src` (Next 16.3 App Router) · `next15-src-js` (Next 16.3 App Router, JavaScript) · `next15-app` (Next 15.5 App Router + Tailwind 4 + Zustand 4 + Vitest 2) · `next-app-no-src` · `next-app-and-pages` · `vite-react` · `vite-react-js` · `vite-react18` (React 18 + Vite 5) · `zustand-4` (React + Vite + Zustand 4) · `vitest-2` (TypeScript + Vitest 2) · `jest-ts` (TypeScript + Jest 30, no framework) · `express-ts` (Express 5) · `express-cjs` (Express 5 CommonJS) · `express4-ts` (Express 4) · `fastify-ts` · `node-cli-ts` (no framework, base rules) · `js-only` (accepted JavaScript) · `mixed-allowjs` (TypeScript + JavaScript with `allowJs`) · `empty` · `pnpm-monorepo` (rejected at root) · `existing-claude-md` (adopt) · `existing-agents-md` (adopt keeps a single H1) · `existing-workflow-file` (conflict) · `edited-managed-block` (not overwritten) · `jsonc-tsconfig-extends` · `tailwind-v3` (skipped with notice) · `shadcn-components-json` · `crlf-line-endings`.

**Registry CI:** every PR touching `registry/` runs `check-registry` and regenerates snapshots so reviewers can see the effect on output.

### 8.3 Rule-Effectiveness Check (release gate)
Before each minor release, run 5 fixed tasks (e.g., "add a feature with a form and server action") in two agents on a fixture project, with and without generated rules. Record convention violations per run in `docs/evals/`. Ship only if the rules reduce violations in at least 4 of 5 tasks. The check is run by hand; an automated harness is not planned (owner, 2026-12-21).

From **0.2** on, the gate includes a **JavaScript** cell (`tests/fixtures/next15-src-js`, language fragment `javascript`) in addition to the TypeScript cell (`next15-src`). Each language cell must pass ≥ 4 of 5 tasks on its own. Checklist items that only apply to TypeScript (`any`, explicit return types) are N/A on pure JavaScript runs; JavaScript cells score module-system, no-TypeScript-syntax-in-`.js`/`.jsx`, and runtime-input checks instead.

---

## 9. Distribution & Registry Policy

The registry is **bundled in the npm package** rather than fetched at runtime:
- Fragments and compilers are released together, so a CLI never receives fragments it can't parse.
- Output is reproducible for a given CLI version (recorded in the manifest).
- Works offline and in CI.
- Fragments are reviewed in PRs and published with npm provenance, with no runtime supply-chain path.

**Version coverage:** each framework is covered for its current major and the previous one. When guidance differs across that span, a new fragment id is added per range (published ids are never renamed). v0.1 ships `nextjs-app-router` (`next >=16.3.0`), `nextjs-app-router-15` (`>=15.0.0 <16.3.0`), `express` (`>=5`), and `express-4` (`>=4 <5`), alongside `nextjs-pages-router`, `react-vite`, and `fastify`. From 0.2, `react-vite` covers `react >=19` with `vite >=5`, and `react-vite-18` covers `react >=18 <19` with `vite >=5`, so React 18/19 × Vite 5/6 pairs are not left as silent holes. Library ranges follow the same rule when guidance differs; when it does not, a single id widens (from 0.2, `zustand` covers `zustand >=4.4.3`, the floor for `zustand/react/shallow`, and `vitest` covers `vitest >=2`). From 0.4, `jest` covers `jest >=29` (Jest 29 and 30) as one id: its guidance uses only the canonical matcher names that both majors accept, and ES module mocking (`jest.unstable_mockModule` under `--experimental-vm-modules`) is the same in both. Its globs are the `vitest` list plus `**/__tests__/**/*.ts` and `**/__tests__/**/*.tsx`, because Jest treats every file under `__tests__` as a test. `jest` and `vitest` list each other in `conflictsWith`, so only a manual selection of both is a conflict; a project with both packages installed gets both (§3.5). Its module-system directive defers to the JavaScript language rules (`{{moduleSystem}}`) rather than adding a placeholder.

Rule fixes ship as patch releases via changesets. Team fragments (v0.3) and opt-in remote registries (v0.6+) provide extensibility.

**Team fragments:** projects can ship local rules and workflows in `.agentinit/fragments/*.md` without waiting for a CLI release. They are validated with the same schema as the bundled registry (see §4.4), merge by id (team wins), and stay under the project's control—agentinit does not own those paths. Remote registries remain a later, opt-in concern (v0.6+).

---

## 10. Community Contribution Guidelines

`CONTRIBUTING.md` enforces:
1. **No CLI code required:** adding a library or framework means adding one `.md` file under `registry/` with valid frontmatter.
2. **Token budget:** each rendered language variant stays under **120 lines** (~800 tokens); dual Contract fences are budgeted per variant.
3. **Actionable directives only:** imperative verbs (`ALWAYS`, `NEVER`, `PREFER`, `FORBID`); no textbook explanations.
4. **Version-aware and sourced:** set `appliesTo` when guidance depends on a major version; cite official docs in `sources` and set `verifiedAt`.
5. **Portable globs:** no brace patterns and no commas; use one glob per extension.
6. **Dual examples:** non-language rule fragments include TypeScript and JavaScript Contract fences (info strings `ts` / `tsx` and `js` / `jsx`), or an explicit `<!-- agentinit:typescript-only -->` marker. Use `{{ext}}` / `{{jsxExt}}` in prose file names. Bump the fragment content `version` (minor) when adding a JavaScript example.
7. **Safety:** fragments must never instruct agents to run network commands, install packages, read secrets, or disable safeguards. `registry/` changes require CODEOWNERS review.
8. **Stable ids:** published `id`s are never renamed; deprecate and replace instead.
9. **Freshness:** fragments with `verifiedAt` older than 6 months are flagged in CI and re-verified or deprecated.

---

## 11. Success Metrics

There is no telemetry, so every metric uses public signals. Targets are for the first **3 months after v0.1** and will be revisited after launch.

| Metric | Target | Measured by |
| :--- | :--- | :--- |
| Weekly npm downloads | 500 | npm download stats |
| GitHub stars | 300 | GitHub |
| Merged community fragments | 10 | GitHub PRs |
| Rule effectiveness | Fewer violations in ≥ 4 of 5 eval tasks | §8.3 |
| User content overwritten | 0 confirmed reports | GitHub issues labeled `data-loss` |
| Time to first rules | < 60 s | Manual check each release |

---

## 12. Risks & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| Agent file formats change (e.g., Windsurf → `.devin/rules`) | One isolated adapter per target, snapshot tests, minimum-version table, fast patch releases |
| Rule content goes stale as libraries evolve | `appliesTo`, `sources`, `verifiedAt`, 6-month freshness check, `doctor` version checks |
| Low-quality or harmful community rules | 3-part formula, CI checks, CODEOWNERS review, safety rules, effectiveness gate |
| Generated rules don't change agent behavior | Effectiveness check before each minor release; prune fragments that don't help |
| Overlap with `ruler`, `rulesync`, and the `agentinit` package | Lead with curated content, detection, workflows, and `doctor`; always show the scoped package name |
| Maintainer burden of many fragments | Narrow v0.1 scope; clear contribution guide; deprecate unmaintained fragments |

---

## 13. Known Limitations (v0.3)

- **Copilot surfaces that ignore `AGENTS.md`** (e.g., JetBrains / Visual Studio / GitHub.com Chat — see `docs/compatibility.md`) only see `.github/copilot-instructions.md`. Opt-in with `init --copilot-inline` (or *Customize* when Copilot is selected) to copy the always-on core (including Project conventions) into that file. A `project-domain` block is not copied.
- **Copilot on Eclipse and Xcode** do not support agent skills, so workflow and manual skills under `.github/skills/` never load there. Always-on rules still reach those surfaces through `.github/copilot-instructions.md` when inline mode is on (see `docs/compatibility.md`).
- **Antigravity skills** have no user-only option, so Antigravity may start a workflow or manual skill without being asked. Workflow descriptions ask the model to run them only on request.
- **Duplicate skill listings** remain where no layout avoids them: with Claude Code and Antigravity both selected, Cursor and Devin Local read `.claude/skills/` and `.agents/skills/`; Copilot CLI also reads `.github/skills/` (see `docs/compatibility.md`).
- **Glob-scoped rules in Claude Code** may not load when a new file is being created. Claude has no description-based rule activation, so `auto` falls back to globs there.
- **Copilot on GitHub.com** reads `applyTo` on path-specific instructions, so those rules may not load when a new file is being created. VS Code loads the same file when `description` matches the task.
- **Monorepos** are detected but not compiled; users run the CLI inside one package.
- **Legacy files** (`.cursorrules`, `.windsurfrules`) are left untouched and keep loading alongside the new rules.
- **Greenfield mode** can't run with `--yes`.
- **Team fragments** are flat files under `.agentinit/fragments/` only (no nested folders or remote registries). A team id that matches a bundled fragment replaces it for that project.
- **Project conventions** come from static analysis (aliases, tests, lint/format). They are not editable fragments; tune detection or wait for a later release if a fact is wrong.
- **`/agentinit-customize`** writes only into the user-owned `project-domain` block via the user's agent; the CLI never calls an LLM.

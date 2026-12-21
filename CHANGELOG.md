# @agentinit/cli

## 0.3.0

### Minor Changes

- 747fd24: Add `add <id...>`: update the saved selection and regenerate affected files (fuzzy suggestions for unknown ids; `--force` for out-of-range or missing packages).
- eb76e53: Add the `/agentinit-customize` workflow so agents can interview about the business domain and write a user-owned `project-domain` block in `AGENTS.md`.
- da68730: Add opt-in Copilot inline mode (`--copilot-inline`) that copies the always-on core into `.github/copilot-instructions.md` for surfaces that ignore `AGENTS.md`.
- 58a446b: Copilot workflows move from `.github/prompts/<id>.prompt.md` to `.github/skills/<id>/SKILL.md`, and manual fragments to `.github/skills/agentinit-<id>/SKILL.md`, with `disable-model-invocation: true` so they run only when invoked. Copilot harness sessions do not load prompt files. The documented minimum for GitHub Copilot in VS Code rises from 1.104 to 1.109 (agent skills). Re-running `init` or `update` removes leftover `.github/prompts` files (hand-edited ones are backed up first). A 0.2.x CLI cannot read a manifest that records `.github/skills/` paths and asks to upgrade, so bump a pinned `doctor` in CI together with the project. BREAKING CHANGE: `--json` `severity` for `stale` can be `warning` for a leftover `.github/prompts/` file when CLI versions differ.
- 7079001: Add a `fragment-update` doctor warning when selected fragment versions differ from the manifest, with fix `npx @agentinit/cli update`. BREAKING CHANGE: `doctor --json` issue kinds gained `fragment-update` (severity `warning`).
- aae8f2e: Add `doctor --format github` for GitHub Actions annotations and `doctor --strict` so warnings fail CI.
- 0b78c66: Warn (instead of error) when `doctor` finds a planned path that is new in a newer CLI and was never recorded in `manifest.files`, so unpinned CI stays green on upgrade. BREAKING CHANGE: `--json` `severity` for `missing` can be `warning` when CLI versions differ.
- 738a13b: Treat the `project-domain` managed block in `AGENTS.md` as user-owned: never hashed, regenerated, or reported as edited by `doctor`.
- b3d52cb: Add `remove <id...>`: drop fragments from the selection, record the opt-out in `excluded`, and regenerate (dependents block unless removed together).
- 05cbfdd: Add a short Project conventions section to the always-on `AGENTS.md` core when path aliases, test location, lint/format tools, or import style are detected.
- 35c64b8: Compile team fragments from `.agentinit/fragments` in `init`, `update`, `add`, `remove`, `list`, and `doctor` (`list --json` adds `source`; `doctor` adds `team-fragment-invalid`). BREAKING CHANGE: `doctor --json` issue kinds gained `team-fragment-invalid` (severity `error`).
- 263a138: Add `update`: non-interactive re-sync from the manifest that lists fragment version changes (`fragmentChanges` in `--json`).
- 1a6753b: Windsurf workflows move from `.windsurf/workflows/<id>.md` to `.devin/skills/<id>/SKILL.md`, with `disable-model-invocation: true` and `triggers: [user]` so they run only when invoked. When Claude Code is also selected, Windsurf skips its own skill files and uses `.claude/skills/` instead, so each workflow appears once in Devin Local. Claude skills also set `triggers: [user]` so Devin Local does not auto-invoke them. The documented Windsurf (Devin Desktop) minimum rises from 1.12.25 to 3.9.19 (Devin Local skills; Cascade workflows no longer load). Re-running `init` or `update` removes leftover `.windsurf/workflows` files (hand-edited ones are backed up first). A 0.2.x CLI cannot read a manifest that records `.devin/skills/` paths and asks to upgrade, so bump a pinned `doctor` in CI together with the project. BREAKING CHANGE: `--json` `severity` for `stale` can be `warning` for a leftover `.windsurf/workflows/` file when CLI versions differ.

## 0.2.0

### Minor Changes

- a682f32: `doctor` reports `unselected` as a warning when the manifest was written by a different CLI version, so new coverage does not fail unpinned CI. Same-version mismatches stay errors. When the running CLI is older than the manifest, the fix asks to upgrade doctor; when it is newer, the fix is re-init with the running version. BREAKING CHANGE: `--json` `severity` for `unselected` can be `warning` when CLI versions differ.
- 0040972: BREAKING CHANGE: JavaScript-only projects exit `0` and write rules instead of exiting `1`. `selections.language` may be `javascript` or `javascript-jsdoc`. Detection records `allowJs`, `checkJs`, and module-system facts on the profile each run (not in the manifest).
- 123010c: Scoped rule globs follow the project language: JavaScript projects get `.js` / `.jsx` patterns, and TypeScript with `allowJs` gets both TypeScript and JavaScript extensions. Fragments still declare each TypeScript glob once.
- 37f9ac5: `doctor` reports `language-changed` when the project moves between JavaScript and TypeScript; `init --yes` switches to the detected family default and regenerates. BREAKING CHANGE: `--json` / doctor issue kinds gained `language-changed`.
- 430abb0: JavaScript language rules state the project's module system (`ES modules` or `CommonJS`) via `{{moduleSystem}}`, treating bundler frameworks as ESM even when `package.json` omits `"type": "module"`.
- 08b7b14: Rule fragments can ship TypeScript and JavaScript Contract examples in the same section; the plan keeps the matching fence and resolves `{{ext}}` / `{{jsxExt}}` from the project language. `check-registry` requires a JavaScript fence or an explicit TypeScript-only marker, and budgets each rendered variant at 120 lines.
- c02f41f: Add `react-vite-18` for React 18 with Vite 5+, and widen `react-vite` to `vite >=5` so React 19 + Vite 5 is covered. Compatible UI libraries accept the new framework id.
- db70323: Widen `vitest` to `vitest >=2` so Vitest 2 projects get the same mocking and assertion rules as Vitest 3.
- bb79430: Greenfield wizard, summary Language row, and error copy treat JavaScript as a first-class language. "Other project" replaces the TypeScript-only sentinel label; empty/wrong folders point at package.json instead of "a TypeScript project".
- 43d076c: Widen `zustand` to `zustand >=4.4.3` so late Zustand 4 projects get matching rules (shared `useShallow` / `zustand/react/shallow` guidance).

### Patch Changes

- f4853ae: Clarify flat placement for client stores (`features/` / `components/`, not top-level `stores/` or `lib/`), show those anti-paths in the Contract, and align the Zustand fragment so globs are not read as a folder mandate.
- 5b4b76a: Document JavaScript support in the README, FAQ, and PRD, and add JavaScript fixtures with an e2e tree snapshot.

## 0.1.2

### Patch Changes

- 1bdd95f: When a manifest fails the schema but records a newer `cliVersion`, report an upgrade message instead of suggesting the file is corrupt or should be deleted.
- e8ae7f6: Resolve installed package versions and the package manager from the workspace lookup root when running inside a workspace package. If you previously initialized inside a monorepo package, re-run `init` — `doctor` may now report a different framework fragment for the version that is really installed.
- 27d7b97: Read locked package versions from `yarn.lock` (classic and berry) and text `bun.lock` when `node_modules` is absent, so `doctor` in CI selects the same fragments as a local `init`. Binary `bun.lockb` is still not parsed.

## 0.1.1

### Patch Changes

- 0df4e0e: When adopting an existing `AGENTS.md` or `ARCHITECTURE.md` that already has an H1, omit the managed block's heading so the file keeps a single top-level heading.
- 8005a2f: Cursor workflows move from `.cursor/commands/<id>.md` to `.cursor/skills/<id>/SKILL.md`. When Claude Code is also selected, Cursor skips its own workflow files and uses `.claude/skills/` instead, so each workflow appears once in Cursor's slash menu. Re-running `init` removes leftover `.cursor/commands` files from 0.1.0 (hand-edited ones are backed up first) so Cursor does not keep a second slash entry. Cursor's documented minimum is now 2.4 (Agent Skills).
- 86ea26d: `doctor` reports rule drift from another CLI version as a `rules-update` warning instead of failing CI. Same-version outdated files and hand edits stay errors.
- 567a75d: Correct `--no-workflows` help (no false default), kind-specific `doctor` edited fix text, and pack only `dist/cli.js` from `dist/`.
- 90b4c93: Tolerate unknown manifest keys (and preserve them on rewrite) so mixed CLI versions stay compatible. Older major/minor CLIs refuse to rewrite a newer project unless `--force`.
- 04381f3: Harden backup folder names with a random suffix, ignore managed-block markers inside fenced code, and report a corrupt manifest from `doctor` as `manifest-invalid` (exit 2) instead of a tool crash.

## 0.1.0

### Minor Changes

- a63622e: First public release. `npx @agentinit/cli` reads a TypeScript project, picks curated, version-aware rules for its stack, and writes them in the native format of Cursor, Claude Code, Windsurf, and GitHub Copilot. Always-on rules go once into a shared `AGENTS.md`. `doctor` then keeps those rules in sync with the project in CI.
  
  - **`init`** detects the framework, libraries, installed versions, `tsconfig.json` strictness, and folder layout, then shows a summary you can accept or customize before anything is written. `--yes` runs without prompts, and `--dry-run` previews the file tree and diffs without writing.
  - **Per-agent output**: scoped rules in `.cursor/rules`, `.claude/rules`, `.windsurf/rules`, and `.github/instructions`. Four workflows (`/new-feature`, `/refactor`, `/review-arch`, `/write-tests`) are written as each agent's slash commands, skills, or prompts. `--no-workflows` leaves them out.
  - **`ARCHITECTURE.md`** describes the folders that exist today, including framework folders such as `app/` and `routes/`, and states conventions for new code without asking agents to move existing files.
  - **Version-aware registry**: Next.js App Router 16.3+ and 15, Pages Router, React + Vite, Express 5 and 4, Fastify, Tailwind CSS, shadcn/ui, TanStack Query, Zustand, React Hook Form + Zod, Vitest, Playwright, TypeScript and TypeScript Strict, and five architectures (Flat, Feature-Based, Layered, Atomic Design, Modular). `list` shows each fragment's supported version range.
  - **Safe re-runs**: generated content lives in managed blocks or manifest-tracked files, so hand-written text is never touched. Edited files prompt (or are skipped with `--yes`), replaced files are backed up, and agentinit only ever writes or deletes files it owns. Re-running with nothing changed writes nothing.
  - **Opt out of a fragment**: deselect a detected fragment in *Customize* and it stays excluded on re-runs and in `doctor`.
  - **`doctor`** is a read-only drift check for CI. Errors (missing, edited, or outdated files, unselected matches, unsupported versions) exit `2`. Warnings (legacy `.cursorrules`, an always-on token budget over 1,500) don't fail the build.
  - **`remove --all`** deletes every file and managed block agentinit generated. Edited files are kept unless you choose to back them up and delete them (or pass `--force`), and earlier backups are never deleted.
  - No accounts, API keys, network calls at runtime, or telemetry.

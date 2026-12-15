# `@agentinit/cli`

**ESLint + Prettier for AI coding agent rules.** Detect your TypeScript or JavaScript stack, stitch curated fragments into tool-native configs for Cursor, Claude Code, Windsurf, and GitHub Copilot, and keep them honest with `doctor`.

```bash
npx @agentinit/cli
```

> The unscoped npm package `agentinit` is **unrelated**. Always use the scoped command above.

No accounts, API keys, LLM calls, or telemetry.

![Demo](docs/demo.gif)

<!-- Re-record from repo root: vhs docs/demo.tape -->

## Quick start

**Existing project** — reads `package.json`, installed versions, `tsconfig.json` / `jsconfig.json`, and folder layout:

```bash
cd your-app
npx @agentinit/cli init
# or non-interactive:
npx @agentinit/cli init --yes
```

**New / empty folder** — short wizard (cannot use `--yes`):

```bash
mkdir my-app && cd my-app
npx @agentinit/cli init
```

Requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0`.

### What you get

| Artifact | Role |
| :--- | :--- |
| `AGENTS.md` | Always-on rules once (budget ~1,500 tokens), including a short Project conventions section when aliases, tests, or lint/format tools are detected; shared by every agent |
| `ARCHITECTURE.md` | Current layout, ownership, and dependency direction |
| Per-agent rules | Scoped fragments in each tool's native format |
| Workflows | `/new-feature`, `/refactor`, `/review-arch`, `/write-tests`, `/agentinit-customize` (skip with `--no-workflows`) |
| `.agentinit/manifest.json` | Committed record of selections and content hashes |

Re-run `init` after dependencies or layout change. When nothing drifted, it prints **Already up to date** and writes nothing. Use `doctor` in CI to catch drift.

## Example output

On a terminal, `npx @agentinit/cli init --yes` on the `next15-src` fixture (Next.js 16.3 App Router, strict TypeScript, only `src/app`) ends with a short per-agent report:

```text
Wrote 23 files for 4 agents
Cursor          1 file   .cursor/
Claude Code     7 files  .claude/
Windsurf        6 files  .windsurf/
GitHub Copilot  7 files  .github/
Shared          AGENTS.md  ARCHITECTURE.md
Context cost  ~893 tokens loaded in every chat (budget 1,500)
Architecture confidence is 0.625, below 0.7. Using Flat / Minimal.
Next steps
1.  Review the changes  git diff
2.  Try a workflow      /new-feature
3.  Check for drift     npx @agentinit/cli doctor
Done.
```

The architecture line appears because a lone `src/app` folder isn't evidence for any architecture. Without `--yes`, `init` asks you to pick one instead.

Piped or CI output (and `--dry-run`) keeps the full file tree. New files are listed; existing files get a diff:

```text
├── .claude
│   ├── rules
│   │   └── agentinit-nextjs-app-router.md (created)
│   └── skills
│       ├── agentinit-customize
│       │   └── SKILL.md (created)
│       ├── new-feature
│       │   └── SKILL.md (created)
│       ├── refactor
│       │   └── SKILL.md (created)
│       ├── review-arch
│       │   └── SKILL.md (created)
│       └── write-tests
│           └── SKILL.md (created)
├── .cursor
│   └── rules
│       └── agentinit-nextjs-app-router.mdc (created)
├── .github
│   ├── copilot-instructions.md (created)
│   ├── instructions
│   │   └── agentinit-nextjs-app-router.instructions.md (created)
│   └── prompts
│       ├── agentinit-customize.prompt.md (created)
│       ├── new-feature.prompt.md (created)
│       ├── refactor.prompt.md (created)
│       ├── review-arch.prompt.md (created)
│       └── write-tests.prompt.md (created)
├── .windsurf
│   ├── rules
│   │   └── agentinit-nextjs-app-router.md (created)
│   └── workflows
│       ├── agentinit-customize.md (created)
│       ├── new-feature.md (created)
│       ├── refactor.md (created)
│       ├── review-arch.md (created)
│       └── write-tests.md (created)
├── AGENTS.md (created)
├── ARCHITECTURE.md (created)
└── CLAUDE.md (created)
Always-on tokens: 893
Architecture confidence is 0.625, below 0.7. Using Flat / Minimal.
```

Always-on content lives once in `AGENTS.md`. Scoped rules and workflows go only to each agent's native files. With Claude Code selected, Cursor defers workflow skills so each slash command appears once: five workflows become fifteen workflow files across Claude, Windsurf, and Copilot. `init --no-workflows` writes the other eight: one rule file per agent, `AGENTS.md`, `ARCHITECTURE.md`, `CLAUDE.md`, and `.github/copilot-instructions.md`.

## Supported stack

From `npx @agentinit/cli list` (TypeScript and JavaScript web projects). A fragment is suggested only when the installed version is in its range:

| Category | Fragment | Applies to |
| :--- | :--- | :--- |
| **Frameworks** | Next.js App Router 16 (`nextjs-app-router`) | `next >=16.3.0` |
| | Next.js App Router 15 (`nextjs-app-router-15`) | `next >=15.0.0 <16.3.0` |
| | Next.js Pages Router (`nextjs-pages-router`) | `next >=13` |
| | React + Vite (`react-vite`) | `react >=19`, `vite >=5` |
| | React 18 + Vite (`react-vite-18`) | `react >=18 <19`, `vite >=5` |
| | Express 5 (`express`) | `express >=5` |
| | Express 4 (`express-4`) | `express >=4 <5` |
| | Fastify (`fastify`) | `fastify >=5` |
| **Libraries** | Tailwind CSS (`tailwind`) | `tailwindcss >=4` |
| | shadcn/ui (`shadcn`) | any version |
| | TanStack Query (`tanstack-query`) | `@tanstack/react-query >=5` |
| | Zustand (`zustand`) | `zustand >=4.4.3` |
| | React Hook Form + Zod (`react-hook-form-zod`) | `react-hook-form >=7`, `zod >=4` |
| | Vitest (`vitest`) | `vitest >=2` |
| | Playwright (`playwright`) | `@playwright/test >=1.40` |
| **Languages** | TypeScript, TypeScript Strict, JavaScript, JavaScript with JSDoc | — |
| **Architectures** | Flat / Minimal, Feature-Based, Layered / Clean, Atomic Design, Modular / By Concern | — |
| **Workflows** | `/new-feature`, `/refactor`, `/review-arch`, `/write-tests`, `/agentinit-customize` | included unless `--no-workflows` |

No matching framework? agentinit still writes base rules (language, architecture, compatible libraries, workflows, and `ARCHITECTURE.md`). A version outside every range (for example Next.js 14) gets the same base rules and a notice.

Browse fragments: `npx @agentinit/cli list`, `list --category library`, or `list --json`.

## Supported agents

Older versions may silently ignore newer formats. **Minimum** is the oldest version that loads everything agentinit writes for that agent.

| Agent | Minimum | What we write |
| :--- | :--- | :--- |
| **Cursor** | 2.4 | `.cursor/rules/*.mdc`, `.cursor/skills/*/SKILL.md` (skipped when Claude Code is selected); reads `AGENTS.md` |
| **Claude Code** | 2.1.84 | `CLAUDE.md` → `@AGENTS.md`, `.claude/rules/*.md`, `.claude/skills/*/SKILL.md` |
| **Windsurf** | 1.12.25 | `.windsurf/rules/*.md`, `.windsurf/workflows/*.md`; root `AGENTS.md` always-on |
| **GitHub Copilot** (VS Code) | 1.104 | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, `.github/prompts/*.prompt.md`; reads `AGENTS.md` |

[`docs/compatibility.md`](docs/compatibility.md) has the minimum for each kind of file (rules, workflows, `AGENTS.md`), the changelog entry behind each one, and known caveats. For example, no Cursor changelog says when it started reading `AGENTS.md`.

OpenAI Codex, Amp, and opencode also read a root `AGENTS.md`. agentinit doesn't write files for them, but they pick up the same always-on rules.

## Commands

```bash
npx @agentinit/cli                 # same as init (interactive)
npx @agentinit/cli init
npx @agentinit/cli init --yes      # non-interactive defaults; never overwrites user content
npx @agentinit/cli init --dry-run  # planned tree + diffs for existing files; write nothing
npx @agentinit/cli init --agents cursor,claude
npx @agentinit/cli init --no-workflows  # skip slash-command workflow files
npx @agentinit/cli init --copilot-inline  # inline always-on rules for Copilot surfaces that ignore AGENTS.md
npx @agentinit/cli doctor          # read-only drift check; exit 2 on issues
npx @agentinit/cli doctor --format github  # GitHub Actions annotations
npx @agentinit/cli doctor --strict # warnings fail (exit 2)
npx @agentinit/cli list
npx @agentinit/cli list --category library
npx @agentinit/cli list --json
npx @agentinit/cli remove --all    # delete every owned file and managed block
npx @agentinit/cli remove zustand  # drop a fragment and record the opt-out
npx @agentinit/cli update          # re-sync rules; list fragment version changes
npx @agentinit/cli add zustand     # add fragments to the saved selection
```

### Flags

| Flag | Behavior |
| :--- | :--- |
| `--yes`, `-y` | Never prompt; use non-interactive defaults. Required when stdin is not a TTY (except `update`, which never prompts). |
| `--dry-run` | Print the planned file tree and diffs for files that already exist; write nothing. New files are listed, not diffed. |
| `--agents <list>` | Comma-separated subset of `cursor,claude,windsurf,copilot`. `AGENTS.md` is always written. |
| `--cwd <path>` | Run against another directory. |
| `--force` | Replace unmanaged and edited files after backing them up. |
| `--json` | Machine-readable output for `init`, `list`, `doctor`, `remove`, `update`, `add`, and `--dry-run`. |
| `--format <text\|github>` | `doctor` only. Default `text`. `github` prints workflow-command annotations, then the plain-text summary. Not combined with `--json`. |
| `--strict` | `doctor` only. Warnings count as failures for the exit code and for `--json` `ok`. |
| `--no-workflows` | On `init`, omit slash-command workflow files. Re-runs keep the setting; turn it back on in *Customize*. |
| `--copilot-inline` | On `init`, copy always-on rules into `.github/copilot-instructions.md` (for Copilot surfaces that ignore `AGENTS.md`). |
| `--no-copilot-inline` | On `init`, keep a pointer to `AGENTS.md` in `.github/copilot-instructions.md`. |
| `-h`, `--help` | Show help. |
| `-v`, `--version` | Show version. |

**Exit codes:** `0` success · `1` error · `2` `doctor` found issues · `130` cancelled.

### Lifecycle

After the first `init`, keep rules in sync without re-running the wizard:

| Command | What it does |
| :--- | :--- |
| `update` | Re-sync an initialized project (same as `init --yes` with a manifest). Never prompts; lists fragment version changes. Prints **Already up to date** when nothing changed. |
| `add <id...>` | Add framework/library fragments to the saved selection (and clear them from `excluded`), then regenerate. Unknown ids get suggestions; out-of-range or missing packages exit `1` unless `--force`. |
| `remove <id...>` | Drop framework/library fragments from the selection, add them to `excluded`, and regenerate so their outputs leave. Unknown ids get suggestions; non-selected ids are reported; removing an id another selected fragment still `requires` exits `1` unless those dependents are removed in the same command. |
| `remove --all` | Undo an init: delete every generated file and managed block plus the manifest. Hand-edited files are kept and reported (interactive mode asks; `--force` backs them up and deletes them); `.agentinit/backups/` is kept if it holds anything. |

Without a manifest, `update`, `add`, and `remove` exit `1` with a "Not initialized" hint. Prefer `update` after a CLI upgrade; use `add` / `remove <id>` when the stack changes without a full re-init.

### Leaving out a fragment

Detected a library you don't want rules for? Run `remove <id>`, or run `init`, choose *Customize*, and deselect it. agentinit records the id under `selections.excluded` in `.agentinit/manifest.json`. Re-runs won't add it back and `doctor` won't report it. Select it again in *Customize*, or run `add <id>`, to undo. `--yes` never changes the excluded list on its own.

### Team fragments

Add project-local rules under `.agentinit/fragments/<id>.md` (flat layout; `category` comes from frontmatter). They use the same frontmatter schema as bundled registry fragments (`sources` / `verifiedAt` optional), compile to every selected agent, and appear in `list` with a `source` of `team` or `replaces bundled`. A team framework/library fragment without `detect` is selected automatically; ones with `detect` follow the usual package/file matching. Invalid team files make write commands exit `1`; `doctor` reports `team-fragment-invalid` and still runs the other checks on the valid ones. Edit a team fragment and re-run `init` or `update` when `doctor` reports `outdated`.

Keep company- or product-specific rules as team fragments. Propose a registry PR when the guidance would help other public projects (see [CONTRIBUTING.md](CONTRIBUTING.md#team-fragment-vs-upstream)).

### Customize with your agent

`/agentinit-customize` is a slash-command workflow (Claude, Cursor, Windsurf, Copilot) that interviews you about the business domain and writes short rules into a user-owned `project-domain` block in `AGENTS.md`. The CLI never calls an LLM; your agent does the interview. agentinit leaves that block alone on `init`, `update`, `add`, and `remove` (including `remove --all`), and `doctor` never reports it as `edited`. Skip workflow files with `--no-workflows` if you do not want the command installed.

### Copilot inline mode

Some Copilot surfaces (JetBrains, Visual Studio, GitHub.com Chat) only read `.github/copilot-instructions.md`, not `AGENTS.md`. Pass `init --copilot-inline` (or enable it under *Customize* when Copilot is selected) to copy the always-on core — including Project conventions — into that file, with a note that it is copied from `AGENTS.md`. A `project-domain` block is not copied. Use `--no-copilot-inline` to restore the short pointer.

### `doctor` in CI

`doctor` checks the manifest, managed files, detected packages, package versions, fragment versions, token budget, and legacy rule files. It never writes.

Each issue is an **error** or a **warning**. Only errors exit `2` by default; pass `--strict` to fail on warnings too:

| Severity | Exit | Issues |
| :--- | :---: | :--- |
| Error | `2` | No manifest; invalid team fragment (`team-fragment-invalid`); a generated file or block that is missing, edited, outdated, unmanaged, or stale; a detected fragment that isn't selected or excluded (when CLI versions match); a selected fragment whose package was removed or whose version left the fragment's range |
| Warning | `0` (or `2` with `--strict`) | Generated rules that differ because another CLI version wrote them (`rules-update`); a matching fragment not selected under a different CLI version (`unselected`); a planned file/block new in a newer CLI and not generated yet (`missing`); a registry fragment newer than the manifest (`fragment-update`); legacy `.cursorrules` / `.windsurfrules` still present; always-on content over the 1,500-token budget |

```text
Legacy files
  .cursorrules still loads alongside the new rules.
    Fix: Remove .cursorrules if you no longer need it.
```

`doctor --json` adds `severity` to each issue (including `team-fragment-invalid`), and `ok` is `true` when there are no errors (or, with `--strict`, when there are no issues at all).

Use `--format github` in GitHub Actions so each issue becomes a file annotation (`::error` / `::warning`), then the usual plain-text summary. Do not combine it with `--json`. Pair with `--strict` when warnings should fail the job.

```yaml
# .github/workflows/agentinit-doctor.yml
name: AgentInit doctor
on:
  pull_request:
  push:
    branches: [main]
jobs:
  doctor:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npx --yes @agentinit/cli@0.3.0 doctor --format github --strict
```

**Pin the version in CI** for reproducible checks. `--format github` and `--strict` need 0.3.0 or newer. From 0.1.1, an unpinned `npx @agentinit/cli doctor` warns (`rules-update`) instead of failing when a newer release generates different rule text than your committed files. From 0.2, new package coverage under a different CLI version also warns (`unselected`) until you re-run `init` or exclude the fragment. From 0.3, outputs that are new in a newer CLI (for example `/agentinit-customize` workflow files) warn as `missing` while CLI versions differ, and `fragment-update` warns when a pinned fragment version is behind the registry. Pinning is still recommended so CI and local runs use the same CLI. To upgrade, run `npx @agentinit/cli@<new version> update` (or `init`) locally, commit the result, and bump the pin in the same pull request.

If you'd rather have Dependabot or Renovate propose upgrades, add the CLI as a dev dependency and run that copy instead: `npm install --save-dev @agentinit/cli`, then `npx --no agentinit doctor` in the workflow, after installing dependencies. `--no` stops npx from downloading the unrelated unscoped `agentinit` package when the local copy is missing.

## How it stays safe

- **Managed blocks** — shared files (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `ARCHITECTURE.md`) only change content between `<!-- agentinit:begin id=… -->` / `<!-- agentinit:end id=… -->` markers. Edits outside the markers stay.
- **Manifest** — `.agentinit/manifest.json` (committed) stores content hashes. Matching hashes regenerate silently; edited files prompt (or are skipped with `--yes`).
- **Backups** — when a file is replaced, a copy goes under `.agentinit/backups/` (gitignored by agentinit).
- **Idempotent** — re-running `init` with the same selections is a no-op when nothing drifted.
- **No telemetry.** Metrics in the PRD use public signals only (npm downloads, GitHub stars, issues).

## How this relates to `/init` in your agent

Agents such as Claude Code and opencode have an `/init` command that asks the model to read your repository and write project notes (`CLAUDE.md` or `AGENTS.md`). Those notes cover what only your code can tell: build steps, quirks, and domain terms. agentinit adds what a model shouldn't improvise: reviewed, version-specific framework rules, written the same way for every agent, plus a `doctor` check that fails CI when they drift. The two work together. Keep your own notes outside the `<!-- agentinit:begin … -->` markers in `AGENTS.md` or `CLAUDE.md`, and agentinit leaves them alone.

## FAQ

**What about my legacy `.cursorrules` / `.windsurfrules`?**  
Left untouched. They keep loading alongside the new files; `doctor` warns they are still present.

**Monorepos?**  
Detected, but v0.1 does not compile a whole workspace. Run the CLI inside one package.

**TypeScript library / CLI / unknown framework?**  
Supported with base rules. agentinit skips framework-specific library fragments and still writes language, architecture, workflows, and `ARCHITECTURE.md`.

**JavaScript-only projects?**  
Supported. Detection picks `javascript`, or `javascript-jsdoc` when `checkJs` is on. Scoped globs use `.js` / `.jsx`; language rules state CommonJS or ES modules.

**Copilot surfaces that ignore `AGENTS.md`?**
See [Copilot inline mode](#copilot-inline-mode).

## Report a problem

Open an issue from the [issue chooser](https://github.com/qivora-labs/agentinit/issues/new/choose):

- **Bug** — something broke or behaved incorrectly
- **Wrong rule** — a generated directive does not match the official docs
- **Fragment request** — a framework or library is missing (`coverage`)
- **Data loss** — content you expected to keep was overwritten or removed

Security reports stay private: [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Adding a library or framework is usually one Markdown file under `registry/`.

## Support

If agentinit helps your workflow, you can sponsor development via [GitHub Sponsors](https://github.com/sponsors/qivora-labs). The CLI stays free, offline, and telemetry-free either way.

## License

[MIT](LICENSE)

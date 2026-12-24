# `@agentinit/cli`

**One command gives every AI coding agent in your project the same reviewed, version-correct rules, and keeps them in sync.**

```bash
npx @agentinit/cli
```

> The unscoped npm package `agentinit` is **unrelated**. Always use the scoped command above.

No accounts, API keys, LLM calls, or telemetry. Requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0`.

![Demo](docs/demo.gif)

<!-- Re-record from repo root: vhs docs/demo.tape -->

## Why use it?

AI coding agents (Cursor, Claude Code, Windsurf, GitHub Copilot) work better when they get project rules, such as "use Server Components by default" or "validate input at the API boundary". Doing that by hand has three problems:

- **Every agent wants a different file format and folder.** You end up copying the same rules into four places.
- **Generic or AI-written rules are often wrong for your versions.** Next.js 15 and Next.js 16 need different advice, for example.
- **Rules go stale.** You upgrade a library, and nobody updates the rules.

agentinit fixes all three. It looks at your project, picks short, reviewed rule files that match your versions, writes them in each agent's own format, and gives you a `doctor` command that fails CI when the rules drift. Think of it as ESLint + Prettier for agent rules.

## Quick start

**In an existing project**, run it from the folder that holds `package.json`:

```bash
cd your-app
npx @agentinit/cli init          # asks a few questions
npx @agentinit/cli init --yes    # or accept the defaults without prompts
```

**In a new, empty folder**, a short wizard asks about your stack. `--yes` doesn't work here, because there is nothing to detect yet.

```bash
mkdir my-app && cd my-app
npx @agentinit/cli init
```

Then review the result with `git diff` and commit it, including `.agentinit/manifest.json`.

## How it works

```text
 your project ──► 1. Detect ──► 2. Choose ──► 3. Write ──► 4. Record ──► 5. Check
                  stack and     matching      each agent's   manifest     doctor
                  versions      fragments     native files                 (CI)
```

1. **Detect.** It reads `package.json`, installed package versions (from `node_modules`, then the lockfile), `tsconfig.json` / `jsconfig.json`, and your folder layout.
2. **Choose.** It picks the **fragments** that match: one for your language, one for your architecture, plus your framework and libraries, but only when the installed version is in the fragment's supported range. Interactive mode lets you review and change the choice under *Customize*.
3. **Write.** It puts each rule where each agent will load it:
   - **Always-on rules** (needed in every chat) go into `AGENTS.md` **once**, within a budget of about 1,500 tokens. All four agents read it.
   - **Scoped rules** (loaded only when the agent works on matching files, such as Next.js rules for your app folder) go into each agent's own rules folder.
   - **Workflows** (slash commands like `/new-feature`) go into each agent's skills folder.
4. **Record.** It saves what it selected and a hash of every file it wrote in `.agentinit/manifest.json`, which you commit.
5. **Check.** `doctor` compares the project with the manifest and reports drift, such as an edited rule file, a new library with no rules yet, or a version that left a fragment's range. It never writes, so it is safe in CI.

Re-running `init` or `update` repeats steps 1–4. When nothing changed, it prints **Already up to date** and writes nothing.

### Words used in this README

| Term | Meaning |
| :--- | :--- |
| **Fragment** | A short, reviewed Markdown rule file for one topic (for example `tailwind`), with the version range it applies to. Bundled ones live in [`registry/`](registry/). |
| **Always-on rule** | A rule every chat needs. Stored once in `AGENTS.md`. |
| **Scoped rule** | A rule that loads only when the agent works on matching files. |
| **Workflow** | A slash command (for example `/write-tests`) that runs a step-by-step procedure. |
| **Managed block** | The part of a shared file (such as `AGENTS.md`) between `<!-- agentinit:begin … -->` and `<!-- agentinit:end … -->`. agentinit only ever changes what is inside these markers. |
| **Manifest** | `.agentinit/manifest.json`: your selections, opt-outs, and content hashes. Commit it. |

## What you get

| File | What it's for |
| :--- | :--- |
| `AGENTS.md` | Always-on rules, written once and shared by every agent. Includes a short *Project conventions* section when it detects path aliases, a test folder, or lint/format tools. |
| `ARCHITECTURE.md` | Your current folder layout, what owns what, and which way dependencies point. |
| `CLAUDE.md` | Imports `AGENTS.md` for Claude Code (`@AGENTS.md`). |
| `.github/copilot-instructions.md` | Points Copilot to `AGENTS.md`. |
| Per-agent rule files | Scoped rules in each agent's native format (see [Supported agents](#supported-agents)). |
| Workflows | `/new-feature`, `/refactor`, `/review-arch`, `/write-tests`, `/agentinit-customize`. Skip them with `--no-workflows`. |
| `.agentinit/manifest.json` | The record of what was selected and written. |

### Example output

`npx @agentinit/cli init --yes` on a Next.js 16.3 App Router project (strict TypeScript, only a `src/app` folder) ends with this report:

```text
Wrote 18 files for 4 agents
Cursor          1 file   .cursor/
Claude Code     7 files  .claude/
Windsurf        1 file   .windsurf/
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

- **Context cost** is how many tokens of always-on rules every chat loads.
- **Architecture confidence** is low here because a lone `src/app` folder doesn't point to any particular architecture. Without `--yes`, `init` asks you to pick one.

<details>
<summary>Full file tree for this example (shown in CI, piped output, and <code>--dry-run</code>)</summary>

New files are listed; files that already exist are shown as a diff.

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
├── .windsurf
│   └── rules
│       └── agentinit-nextjs-app-router.md (created)
├── AGENTS.md (created)
├── ARCHITECTURE.md (created)
└── CLAUDE.md (created)
Always-on tokens: 893
Architecture confidence is 0.625, below 0.7. Using Flat / Minimal.
```

Why Cursor and Windsurf get no workflow files here: both also load Claude Code's `.claude/skills/`, so when Claude Code is selected agentinit skips their copies, and each slash command appears only once. Without Claude Code, Cursor gets `.cursor/skills/` and Windsurf gets `.devin/skills/`. With `--no-workflows`, the same project gets 8 files instead of 18.

</details>

## Common tasks

| I want to… | Run |
| :--- | :--- |
| Set up a project | `npx @agentinit/cli init` |
| See what would change, without writing | `npx @agentinit/cli init --dry-run` |
| Generate files for some agents only | `npx @agentinit/cli init --agents claude,cursor` |
| Re-sync after upgrading dependencies or the CLI | `npx @agentinit/cli update` |
| Add rules for a library | `npx @agentinit/cli add zustand` |
| Stop getting rules for a library | `npx @agentinit/cli remove zustand` |
| See every available fragment | `npx @agentinit/cli list` |
| Check that rules are still correct | `npx @agentinit/cli doctor` |
| Undo everything agentinit wrote | `npx @agentinit/cli remove --all` |

The sections below explain each task in more detail.

### Keep rules in sync after changes

- **Dependencies or the CLI changed:** run `update`. It works like `init --yes` on an already set-up project: it never prompts, lists fragment version changes, and prints **Already up to date** when nothing changed.
- **You want to review your choices again:** run `init` and choose *Customize*.
- **Only one library changed:** use `add <id>` or `remove <id>` instead of a full re-run.

`update`, `add`, and `remove` need an existing manifest. Without one, they exit `1` with a "Not initialized" hint.

### Add or remove a library's rules

```bash
npx @agentinit/cli add tanstack-query    # start using its rules
npx @agentinit/cli remove zustand        # stop using its rules
```

- `add` adds the fragment to your saved selection and regenerates. If the package is missing or its version is outside the fragment's range, it exits `1` unless you pass `--force`.
- `remove` deletes the fragment's output files and records the id under `selections.excluded` in the manifest. Later runs won't add it back, and `doctor` won't complain about it. Run `add <id>` to undo.
- Both commands suggest the right id if you mistype one. You can't remove a fragment that another selected fragment `requires`, unless you remove both in the same command.
- You can also deselect a fragment in `init` → *Customize*. `--yes` never changes the excluded list on its own.

### Add your own team rules

Put project-specific rules in `.agentinit/fragments/<id>.md`. They use the same frontmatter as the bundled fragments ([template](docs/fragment-template.md)); `sources` and `verifiedAt` are optional. agentinit compiles them to every selected agent, just like bundled ones.

- A team framework or library fragment **without** `detect` is always selected. One **with** `detect` is selected only when the package or file matches.
- A team fragment with the same id as a bundled one replaces it. `list` shows the `source` as `team` or `replaces bundled`.
- After editing a team fragment, run `update` (`doctor` reports it as `outdated` until you do).
- An invalid team file makes write commands exit `1`. `doctor` reports it as `team-fragment-invalid` and still checks everything else.

Keep company-specific rules as team fragments. If a rule would help other public projects, propose it for the bundled registry instead (see [CONTRIBUTING.md](CONTRIBUTING.md#team-fragment-vs-upstream)).

### Add business-domain rules

Run `/agentinit-customize` in your agent (Claude Code, Cursor, Windsurf, or Copilot). Your agent interviews you about the business domain and writes short rules into a `project-domain` block in `AGENTS.md`. That block belongs to you: agentinit never changes or removes it (not even with `remove --all`), and `doctor` never reports it as edited. The CLI itself never calls an LLM.

### Keep your own notes

Write anything you like in `AGENTS.md`, `CLAUDE.md`, or the other shared files, **outside** the `<!-- agentinit:begin … -->` / `<!-- agentinit:end … -->` markers. agentinit leaves it alone.

### Check rules in CI with `doctor`

`doctor` reports two kinds of issue:

- **Errors** (exit `2`) mean the rules are wrong or missing. Examples: no manifest, a generated file that was edited or deleted, or a library whose version left its fragment's range.
- **Warnings** (exit `0`) are usually fixed by running `update`. Examples: a newer CLI would write different text, or a registry fragment has a newer version. Pass `--strict` to make warnings fail too.

Every issue comes with a fix:

```text
Legacy files
  .cursorrules still loads alongside the new rules.
    Fix: Remove .cursorrules if you no longer need it.
```

Add this GitHub Actions workflow. `--format github` turns each issue into an annotation on the file:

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

**Pin the CLI version in CI** (`@0.3.0` above) so CI and your machine produce the same rules. `--format github` and `--strict` need 0.3.0 or newer. To upgrade, run `npx @agentinit/cli@<new version> update` locally, commit the result, and bump the pin in the same pull request.

If you'd rather have Dependabot or Renovate propose upgrades, install the CLI as a dev dependency (`npm install --save-dev @agentinit/cli`) and run `npx --no agentinit doctor` after installing dependencies. `--no` stops npx from downloading the unrelated unscoped `agentinit` package when the local copy is missing.

See [all `doctor` checks](#doctor-checks) for the full list.

### Use Copilot in JetBrains, Visual Studio, or GitHub.com

Some Copilot surfaces (JetBrains, Visual Studio, GitHub.com Chat) only read `.github/copilot-instructions.md`, not `AGENTS.md`. Run `init --copilot-inline` (or turn it on under *Customize*) to copy the always-on rules, including *Project conventions*, into that file. The `project-domain` block is not copied. `--no-copilot-inline` goes back to a short pointer.

### Undo everything

```bash
npx @agentinit/cli remove --all
```

Deletes every file and managed block agentinit wrote, plus the manifest. Files you edited by hand are kept and reported (interactive mode asks first; `--force` backs them up, then deletes them). `.agentinit/backups/` is kept if it holds anything.

## Supported stack

TypeScript and JavaScript web projects. A fragment is suggested only when the installed version is in its range (run `npx @agentinit/cli list` for the live list):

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
| | Jest (`jest`) | `jest >=29` |
| | Playwright (`playwright`) | `@playwright/test >=1.40` |
| **Languages** | TypeScript, TypeScript Strict, JavaScript, JavaScript with JSDoc | — |
| **Architectures** | Flat / Minimal, Feature-Based, Layered / Clean, Atomic Design, Modular / By Concern | — |
| **Workflows** | `/new-feature`, `/refactor`, `/review-arch`, `/write-tests`, `/agentinit-customize` | included unless `--no-workflows` |

**Framework not listed, or a version outside every range** (for example Next.js 14)? You still get the base rules: language, architecture, compatible libraries, workflows, and `ARCHITECTURE.md`. An out-of-range version also prints a notice.

Filter the list with `list --category library`, or get JSON with `list --json`.

## Supported agents

**Minimum** is the oldest version that loads everything agentinit writes for that agent. Older versions silently ignore newer formats.

| Agent | Minimum | What we write |
| :--- | :--- | :--- |
| **Cursor** | 2.4 | `.cursor/rules/*.mdc`, `.cursor/skills/*/SKILL.md` (skipped when Claude Code or Antigravity is selected); reads `AGENTS.md` |
| **Claude Code** | 2.1.84 | `CLAUDE.md` → `@AGENTS.md`, `.claude/rules/*.md`, `.claude/skills/*/SKILL.md` |
| **Windsurf** | 3.9.19 | `.windsurf/rules/*.md`, `.devin/skills/*/SKILL.md` (skipped when Claude Code or Antigravity is selected); root `AGENTS.md` always-on |
| **GitHub Copilot** (VS Code) | 1.109 | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, `.github/skills/*/SKILL.md`; reads `AGENTS.md` |
| **Antigravity** | Not pinned (checked against App 2.42.0) | `.agents/rules/*.md`, `.agents/skills/*/SKILL.md`; reads `AGENTS.md`. Selected only when `.agents/rules/`, `.agents/workflows/`, or `.agent/` exists, or with `--agents antigravity` |

[`docs/compatibility.md`](docs/compatibility.md) gives the minimum for each kind of file (rules, workflows, `AGENTS.md`), the changelog entry behind it, and known caveats. For example, no Cursor changelog says when it started reading `AGENTS.md`.

OpenAI Codex, Amp, and opencode also read a root `AGENTS.md`. agentinit doesn't write files for them, but they pick up the same always-on rules.

## How it stays safe

- **Only inside its markers.** In shared files (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `ARCHITECTURE.md`), agentinit changes only the content between its `agentinit:begin` / `agentinit:end` markers.
- **Your edits are detected.** The manifest stores a hash of every generated file. Unchanged files regenerate silently. Files you edited cause a prompt; `--yes` skips them, and `--force` replaces them after a backup.
- **Backups.** A replaced file is first copied to `.agentinit/backups/`, which agentinit adds to `.gitignore`.
- **Safe to re-run.** Running `init` again with the same selections does nothing when nothing drifted.
- **Offline and private.** No accounts, API keys, LLM calls, or telemetry.

## How this relates to `/init` in your agent

Agents such as Claude Code and opencode have an `/init` command that asks the model to read your repository and write project notes (`CLAUDE.md` or `AGENTS.md`). Those notes cover what only your code can tell: build steps, quirks, and domain terms. agentinit adds what a model shouldn't make up: reviewed, version-specific framework rules, written the same way for every agent, plus a `doctor` check that fails CI when they drift. The two work together. Keep your own notes outside the `<!-- agentinit:begin … -->` markers in `AGENTS.md` or `CLAUDE.md`, and agentinit leaves them alone.

## Reference

### Commands

```bash
npx @agentinit/cli                          # same as init (interactive)
npx @agentinit/cli init                     # detect, choose, and write rules
npx @agentinit/cli update                   # re-sync; never prompts
npx @agentinit/cli add <id...>              # add fragments to the selection
npx @agentinit/cli remove <id...>           # drop fragments and record the opt-out
npx @agentinit/cli remove --all             # delete everything agentinit wrote
npx @agentinit/cli list                     # browse fragments
npx @agentinit/cli doctor                   # read-only drift check
```

### Flags

| Flag | Behavior |
| :--- | :--- |
| `--yes`, `-y` | Never prompt; use defaults. Never overwrites your edits. Required when stdin is not a TTY (except `update`, which never prompts). |
| `--dry-run` | Print the planned file tree, with diffs for files that already exist; write nothing. |
| `--agents <list>` | Comma-separated subset of `cursor,claude,windsurf,copilot,antigravity`. `AGENTS.md` is always written. |
| `--cwd <path>` | Run against another directory. |
| `--force` | Replace unmanaged and edited files after backing them up. |
| `--json` | Machine-readable output for `init`, `list`, `doctor`, `remove`, `update`, `add`, and `--dry-run`. |
| `--no-workflows` | `init` only. Skip slash-command workflow files. Later runs keep this setting; turn workflows back on in *Customize*. |
| `--copilot-inline` | `init` only. Copy always-on rules into `.github/copilot-instructions.md`. |
| `--no-copilot-inline` | `init` only. Keep a pointer to `AGENTS.md` in `.github/copilot-instructions.md`. |
| `--category <name>` | `list` only. Show one category. |
| `--format <text\|github>` | `doctor` only. Default `text`. `github` prints GitHub Actions annotations, then the plain-text summary. Can't be combined with `--json`. |
| `--strict` | `doctor` only. Warnings also fail (exit `2`, and `ok: false` in `--json`). |
| `--all` | `remove` only. Remove every owned file, managed block, and the manifest. |
| `-h`, `--help` | Show help. |
| `-v`, `--version` | Show version. |

**Exit codes:** `0` success · `1` error · `2` `doctor` found issues · `130` cancelled.

### `doctor` checks

`doctor` checks the manifest, managed files, detected packages, package versions, fragment versions, the token budget, and legacy rule files. It never writes.

| Severity | Exit | Issues |
| :--- | :---: | :--- |
| Error | `2` | No manifest; invalid team fragment (`team-fragment-invalid`); a generated file or block that is missing, edited, outdated, unmanaged, or stale; a detected fragment that is neither selected nor excluded (when CLI versions match); a selected fragment whose package was removed or whose version left the fragment's range |
| Warning | `0` (or `2` with `--strict`) | Generated rules differ because another CLI version wrote them (`rules-update`); a matching fragment isn't selected under a different CLI version (`unselected`); a file or block that a newer CLI adds hasn't been generated yet (`missing`); a registry fragment is newer than the manifest (`fragment-update`); legacy `.cursorrules` / `.windsurfrules` are still present; always-on content is over the 1,500-token budget |

`doctor --json` adds a `severity` to each issue. `ok` is `true` when there are no errors (with `--strict`, when there are no issues at all).

<details>
<summary>How unpinned <code>doctor</code> runs changed across versions</summary>

When CI runs a different CLI version than the one that wrote your files:

- **From 0.1.1:** different rule text from a newer release is a warning (`rules-update`), not an error.
- **From 0.2:** newly supported packages are a warning (`unselected`) until you re-run `init` or exclude the fragment.
- **From 0.3:** outputs that are new in a newer CLI (for example the `/agentinit-customize` workflow files) are a warning (`missing`), and a pinned fragment version behind the registry is a warning (`fragment-update`).

Pinning is still recommended so CI and local runs use the same CLI.

</details>

## FAQ

**What happens to my old `.cursorrules` / `.windsurfrules`?**
agentinit leaves them untouched. They keep loading alongside the new files, and `doctor` warns that they are still present.

**Monorepos?**
Run the CLI inside one package. At a monorepo root (pnpm, npm/Yarn workspaces, Turborepo, Nx, Lerna), it stops with exit `1` and tells you to do that.

**TypeScript library, CLI, or a framework you don't support?**
Supported with base rules. agentinit skips framework-specific library fragments and still writes language, architecture, workflows, and `ARCHITECTURE.md`.

**JavaScript-only projects?**
Supported. Detection picks `javascript`, or `javascript-jsdoc` when `checkJs` is on. Scoped rules target `.js` / `.jsx` files, and the language rules state whether the project uses CommonJS or ES modules.

**Copilot surfaces that ignore `AGENTS.md`?**
See [Use Copilot in JetBrains, Visual Studio, or GitHub.com](#use-copilot-in-jetbrains-visual-studio-or-githubcom).

## Report a problem

Open an issue from the [issue chooser](https://github.com/qivora-labs/agentinit/issues/new/choose):

- **Bug**: something broke or behaved incorrectly
- **Wrong rule**: a generated directive does not match the official docs
- **Fragment request**: a framework or library is missing (`coverage`)
- **Data loss**: content you expected to keep was overwritten or removed

Security reports stay private: [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Adding a library or framework is usually one Markdown file under `registry/`.

## Support

If agentinit helps your workflow, you can sponsor development via [GitHub Sponsors](https://github.com/sponsors/qivora-labs). The CLI stays free, offline, and telemetry-free either way.

## License

[MIT](LICENSE)

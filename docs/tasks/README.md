# v0.4 and v0.5 Task Breakdown

The next two releases from [`PRD.md`](../PRD.md) §7 are split into small, self-contained tasks: **v0.4** (coverage and the Antigravity target, T104–T123) and **v0.5** (monorepo support, T96–T103, T124, T125). The owner split the original breadth release in two on 2026-12-22, after the task ids were assigned, so v0.5's monorepo tasks have lower numbers than v0.4's. Each task is sized for **one agent session** and produces **one reviewable PR**.

Completed tasks for v0.1 through 0.3 (T00–T95) live in [`completed.md`](completed.md). Their task files stay in this folder.

## How to Run a Task

1. Pick a task whose dependencies are all `done` (see the index below). A dependency that is not listed here is in [`completed.md`](completed.md) and is already `done`.
2. Create a branch: `task/<id>-<slug>` (e.g., `task/T106-jest`) from the release branch of the task's release, `release/0.4` or `release/0.5` (see **Release branches** below). Until `release/0.4` exists, this planning work may land on `main`.
3. Start a **fresh** agent session and run `/implement-task <id>` (e.g., `/implement-task T106`). Agents without slash commands: *"Follow docs/workflows/implement-task.md for task T106."*
4. Optionally, in another fresh session, run `/review-task <id>` for an independent read-only review.
5. Review the diff yourself, run the Verify commands, then open a PR into that release branch (or into `main` only for this planning PR).

`/commit-changes` commits the working tree when you need a commit outside `/implement-task`. `/pr-summary` drafts the pull request title and description against the PR's base branch. Neither command pushes or opens the pull request.

For registry content, `/write-fragment <id>` guides authoring one fragment at a time. The content tasks in this release (T106–T113, T115–T120) follow the Content Tasks checklist below.

**Why fresh sessions:** a new session starts with a clean context window, so earlier tasks' details don't crowd out the current one. Everything a task needs is in its file, `AGENTS.md`, and the referenced PRD sections.

## Release branches

Each release uses its own long-lived branch, the same way as 0.2 and 0.3:

1. Merge this planning change to `main`, then cut `release/0.4` from `main`.
2. v0.4 task PRs (T104–T123) target `release/0.4`. CI runs on every pull request; `release.yml` publishes only from `main`.
3. After any 0.3.x patch lands on `main`, merge `main` into `release/0.4`.
4. When T104–T122 are done, T123 merges `release/0.4` into `main`; the Version Packages PR proposes `0.4.0`.
5. After `0.4.0` is published, cut `release/0.5` from `main`. The v0.5 tasks (T96–T103, T124, T125) start then, so they build on the Antigravity target and the new fragments. T125 merges `release/0.5` into `main` for `0.5.0`.

Creating and protecting each release branch is an owner operation listed in [`backlog.md`](backlog.md).

## Rules for Agents
- Do only what the task's **Scope** lists. Items under **Out of scope** belong to other tasks.
- Small, necessary edits outside the scope (e.g., exporting a type from an earlier module) are fine; mention them in the PR description.
- If the task conflicts with the PRD or the code from a previous task, stop and ask.
- Record decisions or discovered gaps in the task file's **Notes** section.
- Tasks with a **Decisions (owner, before starting)** section: stop and ask before writing code; record answers under **Notes** and in the PRD when the task says so. Items marked **Decided (owner, 2026-12-22)** are already settled.
- **Invariant:** for an existing single-package project whose setup doesn't change, `init` output stays byte-identical, apart from planned changes in v0.4: rules from new fragments that match the project (T106–T113, T115–T120), Vite directives moving from `react-vite` / `react-vite-18` into `vite` (T109), and Zod directives moving from `react-hook-form-zod` into `zod` (T108). The Antigravity target is new behavior: Antigravity is never added to a project that has no Antigravity files unless the user selects it. In v0.5, monorepo-root output is new behavior and single-package output does not change.
- **Unpinned CI must not break on upgrade.** When `manifest.cliVersion` differs from the running CLI, any doctor issue caused only by the newer CLI's new output or coverage is a **warning**, not an error (T49, T71, T84).
- **`compatibleWith` across tasks.** A framework task adds its id to the `compatibleWith` of every library fragment that has already landed and whose guidance holds for it; a library task lists every framework that has already landed. Whichever task lands second makes the link.

## Definition of Done (every task)
- [ ] All acceptance criteria in the task file are checked.
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.
- [ ] New behavior is covered by tests.
- [ ] PRD updated if behavior was clarified or changed (with the user's approval).
- [ ] Status set to `done` in the index below.
- [ ] One conventional commit (or a few, all conventional), with no co-author trailers.
- [ ] A changeset when users can see the change (`minor` for a new command, flag, `--json` field or kind, fragment, target, or a change to generated output).

## Content Tasks Checklist
Rule and workflow fragments need extra care because agents will follow them literally:
- [ ] Every directive was checked against current official docs for the `appliesTo` version; those URLs are in `sources`.
- [ ] Directives are specific to the library, not generic advice ("write clean code").
- [ ] Each rule fragment has Boundary, Directives (`ALWAYS`/`NEVER`/`PREFER`/`FORBID`/`DEFAULT`), and a Good vs. Anti-Pattern code block.
- [ ] Dual-language rule fragments include TypeScript and JavaScript Contract examples, or an explicit TypeScript-only marker. Component-file frameworks follow T114's fence rules.
- [ ] No instructions to move existing files, run network commands, install packages, or read secrets. Data-layer fragments never suggest destructive or remote database commands.
- [ ] Version ranges follow PRD §9 (current and previous major at task time; a new id only when guidance differs), checked against npm and release notes on the day of the task.
- [ ] `pnpm registry:check` passes.
- [ ] A human reviewed the content before merge.

## Dependency Graph

### v0.4

```mermaid
graph LR
  T104 --> T105
  T109 --> T115 & T117 & T119 & T120
  T114 --> T117 & T118 & T119 & T120
  T105 & T106 & T107 & T108 & T109 & T110 & T111 & T112 & T113 --> T121
  T115 & T116 & T117 & T118 & T119 & T120 --> T121
  T105 & T115 & T117 --> T122
  T121 & T122 --> T123
```

### v0.5

```mermaid
graph LR
  T96 --> T97
  T97 --> T98
  T97 & T98 --> T99
  T97 & T98 --> T100
  T99 & T100 --> T101
  T101 --> T102
  T102 --> T103
  T103 --> T124
  T103 & T124 --> T125
```

**Parallel waves** (tasks in the same wave can run in separate sessions at the same time):

| Wave | Release | Tasks |
| :--- | :--- | :--- |
| 37 | 0.4 | T104, T106, T107, T108, T109, T110, T111, T112, T113, T114, T116 |
| 38 | 0.4 | T105, T115, T117, T118, T119, T120 |
| 39 | 0.4 | T121, T122 |
| 40 | 0.4 | T123 |
| 41 | 0.5 | T96 |
| 42 | 0.5 | T97 |
| 43 | 0.5 | T98 |
| 44 | 0.5 | T99, T100 |
| 45 | 0.5 | T101 |
| 46 | 0.5 | T102 |
| 47 | 0.5 | T103 |
| 48 | 0.5 | T124 |
| 49 | 0.5 | T125 |

Running tasks in parallel is optional. When working solo, finish v0.4 first, then follow the index order within each release.

Tasks in the same wave can touch the same files (`src/ui/catalog.ts`, library `compatibleWith` lists, `src/types.ts`, `src/owned-paths.ts`, snapshots, PRD §4.2 / §8.2 / §9). Rebase on the release branch before opening each PR.

## Task Index

Size: **S** ≈ under 1 hour of agent work · **M** ≈ 1–3 hours · **L** ≈ a long session; split it if it doesn't fit.

### v0.4 — Coverage and Antigravity

| ID | Task | Milestone | Depends on | Size | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [T104](T104-target-antigravity.md) | Antigravity target: agent selection and scoped rules | M21 | — | M | done |
| [T105](T105-antigravity-skills.md) | Antigravity: workflow and manual skills | M21 | T104 | M | done |
| [T106](T106-jest.md) | Content: Jest | M22 | — | M | todo |
| [T107](T107-tailwind-3.md) | Content: Tailwind CSS v3 | M22 | — | M | todo |
| [T108](T108-zod.md) | Content: Zod | M22 | — | M | todo |
| [T109](T109-vite.md) | Content: Vite (and `skipWith`) | M22 | — | M | todo |
| [T110](T110-prisma.md) | Content: Prisma | M22 | — | M | todo |
| [T111](T111-drizzle.md) | Content: Drizzle ORM | M22 | — | M | todo |
| [T112](T112-redux-toolkit.md) | Content: Redux Toolkit | M22 | — | M | todo |
| [T113](T113-trpc.md) | Content: tRPC | M22 | — | M | todo |
| [T114](T114-component-file-frameworks.md) | Support for component-file frameworks | M23 | — | M | todo |
| [T115](T115-nestjs.md) | Content: NestJS | M23 | T109 | M | todo |
| [T116](T116-hono.md) | Content: Hono | M23 | — | M | todo |
| [T117](T117-vue.md) | Content: Vue.js | M23 | T114, T109 | M | todo |
| [T118](T118-angular.md) | Content: Angular | M23 | T114 | M | todo |
| [T119](T119-svelte-sveltekit.md) | Content: Svelte and SvelteKit | M23 | T114, T109 | L | todo |
| [T120](T120-astro.md) | Content: Astro | M23 | T114, T109 | M | todo |
| [T121](T121-fixtures-docs-0-4.md) | 0.4 fixtures, acceptance tests, and docs | M24 | T105, T106–T113, T115–T120 | M | todo |
| [T122](T122-effectiveness-eval-0-4.md) | Effectiveness eval: new frameworks and Antigravity | M24 | T105, T115, T117 | M | todo |
| [T123](T123-release-gate-0-4.md) | 0.4 release gate | M24 | T121, T122 | M | todo |

### v0.5 — Monorepos

v0.5 tasks start after `0.4.0` is published, so every v0.4 task counts as a met dependency.

| ID | Task | Milestone | Depends on | Size | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [T96](T96-workspace-packages.md) | Discover workspace packages | M20 | — | M | todo |
| [T97](T97-monorepo-profile.md) | Monorepo profile | M20 | T96 | L | todo |
| [T98](T98-monorepo-manifest.md) | Monorepo manifest and owned paths | M20 | T97 | M | todo |
| [T99](T99-nested-core.md) | Nested core per package | M20 | T97, T98 | M | todo |
| [T100](T100-root-scoped-rules.md) | Root scoped rules with package-prefixed globs | M20 | T97, T98 | L | todo |
| [T101](T101-monorepo-init.md) | `init` at a monorepo root | M20 | T99, T100 | L | todo |
| [T102](T102-monorepo-lifecycle-doctor.md) | Lifecycle commands and `doctor` in a monorepo | M20 | T101 | L | todo |
| [T103](T103-monorepo-fixtures-docs.md) | Monorepo fixtures, acceptance tests, and docs | M20 | T102 | M | todo |
| [T124](T124-effectiveness-eval-0-5.md) | Effectiveness eval: monorepo | M25 | T103 | M | todo |
| [T125](T125-release-gate-0-5.md) | 0.5 release gate | M25 | T103, T124 | M | todo |

### Milestone notes

**v0.4.** The owner split the original breadth release on 2026-12-22: coverage and Antigravity ship first because they are mostly content, run in parallel, and help every single-package project; monorepo support follows in v0.5 so its risk doesn't hold them back.

**M21 — Antigravity target** comes from backlog P3.3, narrowed to Antigravity only (owner, 2026-12-22; other targets dropped). Antigravity reads the root `AGENTS.md` natively, so it needs no entry file. Scoped rules are native rule files under `.agents/rules/` with `trigger` / `globs` frontmatter (the same format as Windsurf). Workflows and manual fragments are skills under `.agents/skills/`. Owner decision on 2026-12-22: workflows are skills, accepting that Antigravity may start one on its own (it has no user-only option).

**M22 — Coverage: libraries** and **M23 — Coverage: frameworks** come from backlog P3.2. Owner selection on 2026-12-22: Jest, Tailwind CSS v3, Zod, Vite, Prisma, Drizzle, Redux Toolkit, tRPC, NestJS, Hono, Vue.js, Angular, Svelte & SvelteKit, and Astro. Nuxt, Expo / React Native, React Router v7, MSW, Storybook, and `node-library` stay in the backlog. T114 adds what component-file frameworks need (`.vue`, `.svelte`, `.astro`, Angular `.html`) so the content tasks only add Markdown and fixtures. T109 introduces the optional `skipWith` frontmatter field that T115, T119, and T120 may use.

**M24 — 0.4 release gate** covers cross-feature fixtures and docs, a manual effectiveness eval for a new framework and Antigravity's glob rules (PRD §8.3), and the merge/publish checklist for `0.4.0`.

**v0.5** ships monorepo support on its own, built on everything in v0.4.

**M20 — Monorepo support** comes from backlog P3.1. Owner decision on 2026-12-22: **nested core + root rules**. The root `AGENTS.md` holds repository-wide content and a Packages table; each package gets its own `AGENTS.md`, with a `CLAUDE.md` importing it, because Claude Code ignores nested `AGENTS.md` when a root `CLAUDE.md` exists. Scoped rules and workflows are written once at the root with package-prefixed globs (`{{pkg}}`), because nested rule and skill folders are documented only for some agents. Research notes (2026-12-21) are summarized in PRD §7 v0.5.

**M25 — 0.5 release gate** covers a manual effectiveness eval for the monorepo core (PRD §8.3) and the merge/publish checklist for `0.5.0`. T103 covers the monorepo fixtures and docs, including monorepos that use the v0.4 frameworks and Antigravity.

**Later releases:** frameworks beyond JavaScript and TypeScript (v0.6+) and the remaining P3.2 coverage stay in [`backlog.md`](backlog.md).

## Task File Template
Every task file uses the same sections: **Goal**, **Context**, **Scope**, **Out of scope**, **Implementation notes**, **Acceptance criteria**, **Verify**, **Commit**, **Notes**. Tasks that need an owner choice before coding also have **Decisions (owner, before starting)**.

# v0.3 Task Breakdown

The v0.3 scope from [`PRD.md`](../PRD.md) §7 (lifecycle and customization) is split into small, self-contained tasks. Each task is sized for **one agent session** and produces **one reviewable PR**.

Completed tasks for v0.1 through 0.2 (T00–T76) live in [`completed.md`](completed.md). Their task files stay in this folder.

## How to Run a Task

1. Pick a task whose dependencies are all `done` (see the index below). A dependency that is not listed here is in [`completed.md`](completed.md) and is already `done`.
2. Create a branch: `task/<id>-<slug>` (e.g., `task/T77-sync-core`), from `release/0.3` once that branch exists (see **Release branch** below). Until then, this planning work may land on `main`.
3. Start a **fresh** agent session and run `/implement-task <id>` (e.g., `/implement-task T77`). Agents without slash commands: *"Follow docs/workflows/implement-task.md for task T77."*
4. Optionally, in another fresh session, run `/review-task <id>` for an independent read-only review.
5. Review the diff yourself, run the Verify commands, then open a PR into `release/0.3` (or into `main` only for this planning PR).

`/commit-changes` commits the working tree when you need a commit outside `/implement-task`. `/pr-summary` drafts the pull request title and description against the PR's base branch. Neither command pushes or opens the pull request.

For registry content, `/write-fragment <id>` guides authoring one fragment at a time. The content task in this release (T85) follows the Content Tasks checklist below.

**Why fresh sessions:** a new session starts with a clean context window, so earlier tasks' details don't crowd out the current one. Everything a task needs is in its file, `AGENTS.md`, and the referenced PRD sections.

## Release branch

0.3 implementation work uses a long-lived `release/0.3` branch, the same way as 0.2:

1. Merge this planning change to `main`, then cut `release/0.3` from `main`.
2. Each task PR targets `release/0.3` (not `main`). CI runs on every pull request; `release.yml` publishes only from `main`.
3. After any 0.2.x patch lands on `main`, merge `main` into `release/0.3`.
4. When T77–T92, T94, and T95 are done, T93 merges `release/0.3` into `main`; the Version Packages PR proposes `0.3.0`.

Creating and protecting `release/0.3` is an owner operation listed in [`backlog.md`](backlog.md).

## Rules for Agents
- Do only what the task's **Scope** lists. Items under **Out of scope** belong to other tasks.
- Small, necessary edits outside the scope (e.g., exporting a type from an earlier module) are fine; mention them in the PR description.
- If the task conflicts with the PRD or the code from a previous task, stop and ask.
- Record decisions or discovered gaps in the task file's **Notes** section.
- Tasks with a **Decisions (owner, before starting)** section: stop and ask before writing code; record answers under **Notes** and in the PRD when the task says so.
- **Invariant:** for an existing project whose setup doesn't change, `init` output stays byte-identical, apart from planned changes: the new `/agentinit-customize` workflow files (T85), the Project conventions section in `AGENTS.md` (T87), and Windsurf / Copilot workflows moving to skills (T94, T95). Everything else in 0.3 is opt-in: new commands, team fragments, the `project-domain` block, `--format github`, `--strict`, and Copilot inline mode.
- **Unpinned CI must not break on upgrade.** When `manifest.cliVersion` differs from the running CLI, any doctor issue caused only by the newer CLI's new output is a **warning**, not an error (T49, T71, T84).

## Definition of Done (every task)
- [ ] All acceptance criteria in the task file are checked.
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.
- [ ] New behavior is covered by tests.
- [ ] PRD updated if behavior was clarified or changed (with the user's approval).
- [ ] Status set to `done` in the index below.
- [ ] One conventional commit (or a few, all conventional), with no co-author trailers.
- [ ] A changeset when users can see the change (`minor` for a new command, flag, `--json` field or kind, or a change to generated output).

## Content Tasks Checklist
Rule and workflow fragments need extra care because agents will follow them literally:
- [ ] Every directive was checked against current official docs for the `appliesTo` version; those URLs are in `sources`.
- [ ] Directives are specific to the library, not generic advice ("write clean code").
- [ ] Each rule fragment has Boundary, Directives (`ALWAYS`/`NEVER`/`PREFER`/`FORBID`/`DEFAULT`), and a Good vs. Anti-Pattern code block.
- [ ] Dual-language rule fragments include TypeScript and JavaScript Contract examples, or an explicit TypeScript-only marker.
- [ ] No instructions to move existing files, run network commands, install packages, or read secrets.
- [ ] `pnpm registry:check` passes.
- [ ] A human reviewed the content before merge.

## Dependency Graph

```mermaid
graph LR
  T77 --> T78
  T77 --> T79
  T77 --> T80
  T81 --> T82
  T83 --> T85
  T84 --> T85
  T86 --> T87
  T78 --> T89
  T85 --> T92
  T87 --> T92
  T78 & T79 & T80 & T82 & T85 & T87 & T88 & T89 & T90 --> T91
  T91 --> T93
  T92 --> T93
  T94 --> T93
  T95 --> T93
```

**Parallel waves** (tasks in the same wave can run in separate sessions at the same time):

| Wave | Tasks |
| :--- | :--- |
| 31 | T77, T81, T83, T84, T86, T88, T90 |
| 32 | T78, T79, T80, T82, T85, T87 |
| 33 | T89, T92 |
| 34 | T91 |
| 35 | T94, T95 |
| 36 | T93 |

Running tasks in parallel is optional. When working solo, follow the index order (T94 and T95 before T93); it respects every dependency.

Tasks in the same wave can touch the same files (`src/main.ts`, `src/doctor/checks.ts`, `src/io/manifest.ts`, `src/owned-paths.ts`, snapshots). Rebase on `release/0.3` before opening each PR.

## Task Index

Size: **S** ≈ under 1 hour of agent work · **M** ≈ 1–3 hours · **L** ≈ a long session; split it if it doesn't fit.

| ID | Task | Milestone | Depends on | Size | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [T77](T77-sync-core.md) | Shared sync core and fragment id matching | M14 | — | M | done |
| [T78](T78-update-command.md) | `update` command | M14 | T77 | M | done |
| [T79](T79-add-command.md) | `add <id...>` command | M14 | T77 | M | done |
| [T80](T80-remove-ids.md) | `remove <id...>` | M14 | T77 | M | done |
| [T81](T81-team-fragments-load.md) | Team fragments: load, validate, and merge | M15 | — | M | done |
| [T82](T82-team-fragments-commands.md) | Team fragments in `init`, `doctor`, and `list` | M15 | T81 | M | done |
| [T83](T83-project-domain-block.md) | User-owned `project-domain` block | M15 | — | M | done |
| [T84](T84-doctor-version-aware-missing.md) | Version-aware `missing` for new outputs | M15 | — | S | done |
| [T85](T85-customize-workflow.md) | Content: `/agentinit-customize` workflow | M15 | T83, T84 | M | done |
| [T86](T86-detect-conventions.md) | Detect project conventions | M16 | — | L | done |
| [T87](T87-render-conventions.md) | Project conventions section in `AGENTS.md` | M16 | T86 | M | done |
| [T88](T88-doctor-github-format-strict.md) | `doctor --format github` and `--strict` | M17 | — | M | done |
| [T89](T89-doctor-fragment-update.md) | `doctor` reports newer fragment versions | M17 | T78 | S | done |
| [T90](T90-copilot-inline.md) | Copilot inline mode | M18 | — | M | done |
| [T91](T91-lifecycle-fixtures-docs.md) | 0.3 fixtures, acceptance tests, and docs | M19 | T78–T80, T82, T85, T87–T90 | M | done |
| [T92](T92-effectiveness-eval-0-3.md) | Effectiveness eval: conventions and customize | M19 | T85, T87 | M | done |
| [T94](T94-windsurf-workflow-skills.md) | Windsurf workflows move to skills | M19 | T51 | M | todo |
| [T95](T95-copilot-workflow-skills.md) | Copilot workflows move to skills | M19 | T51, T90 | M | todo |
| [T93](T93-release-gate-0-3.md) | 0.3 release gate | M19 | T91, T92, T94, T95 | M | todo |

**M14 — Lifecycle commands** comes from PRD §6.6 and backlog P2.1. T77 pulls the "re-sync from a manifest" path out of `init` so `update`, `add`, and `remove <id>` share one pipeline and one set of safety rules. Owner decision on 2026-11-30: `add` of a fragment outside its `appliesTo` range exits `1` unless `--force`.

**M15 — Team fragments and customization** comes from backlog P2.2 and P2.3 (PRD Pillar 5). Owner decision on 2026-11-30: a team fragment with the same id as a bundled fragment replaces it. T84 is new: the customize workflow adds files to every project, and without T84 an unpinned `doctor` would report them as `missing` errors.

**M16 — Project conventions** comes from backlog P2.4 (approved for 0.3 on 2026-11-30). Facts come from static analysis only; there are no LLM calls.

**M17 — `doctor` for CI** comes from backlog P2.5. Owner decision on 2026-11-30: GitHub annotations (`--format github`), `--strict`, and a fragment-update warning. No SARIF and no separate GitHub Action in 0.3.

**M18 — Copilot inline mode** comes from PRD §7 v0.3 and backlog P2.6.

**M19 — 0.3 release gate** covers fixtures, docs, an effectiveness eval for the two content changes that reach every project (PRD §8.3), Windsurf and Copilot workflows moving to skills (T94, T95; owner no-go on 2026-12-16 until those land), and the merge/publish checklist for `0.3.0`.

**Later releases:** breadth (v0.4) and frameworks beyond JavaScript and TypeScript (v0.5+) stay in [`backlog.md`](backlog.md).

## Task File Template
Every task file uses the same sections: **Goal**, **Context**, **Scope**, **Out of scope**, **Implementation notes**, **Acceptance criteria**, **Verify**, **Commit**, **Notes**. Tasks that need an owner choice before coding also have **Decisions (owner, before starting)**.

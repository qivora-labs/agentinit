# T85 · Content: `/agentinit-customize` Workflow

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M15 — Team fragments and customization | T83, T84 | T91, T92 | §2 Pillar 5, §5.5, §7 | M |

## Goal
A bundled workflow fragment, `agentinit-customize`, that has the user's own IDE agent interview them about the project's business domain and write short, specific rules into the `project-domain` block of `AGENTS.md`.

## Context
PRD Pillar 5 (Zero-API Customizer): no API keys or LLM calls from the CLI; the user's agent does the work. T83 makes the `project-domain` block user-owned; T84 makes sure the new workflow files don't fail unpinned CI. This is a **content task**: follow the Content Tasks checklist in [`README.md`](README.md) and `/write-fragment`.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §5.5.
1. **Id and slash name.** Recommended: `agentinit-customize` (slash command `/agentinit-customize`), so it can't clash with a team's own `/customize`.
2. **Interview length.** Recommended: at most about 8 questions (domain terms, invariants and money/time rules, external systems, forbidden actions, naming), then a draft for the user to approve before anything is written.
3. **Output budget.** Recommended: the workflow tells the agent to keep the block under about 300 tokens, using the same directive style as registry fragments (`ALWAYS` / `NEVER` / `PREFER`).

## Scope
1. `registry/workflows/agentinit-customize.md` with frontmatter and body per PRD §4.4 and §5.5, compiled to all four targets.
2. The body tells the agent to: read `AGENTS.md` and `ARCHITECTURE.md` first; ask the questions one at a time; show the draft; write **only** between the `project-domain` markers (creating them at the end of `AGENTS.md` when absent); never touch other agentinit blocks; never include secrets, credentials, or customer data.
3. Respect `--no-workflows` (no special casing).
4. PRD §5.5 workflow table; README workflows table.
5. Snapshot updates for every fixture (new files). Confirm with a test that an unpinned `doctor` on a 0.2 manifest reports the new files as warnings (T84).
6. `minor` changeset (new generated files for every project).

## Out of scope
- CLI changes (T83, T84).
- An eval of the workflow (T92).

## Implementation notes
- Check each target's slash-command format and argument handling against `docs/compatibility.md`; the workflow takes no arguments.
- Hand-test once in at least one agent (Claude Code or Cursor) and record the result under **Notes**.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] Content Tasks checklist complete; `pnpm registry:check` passes.
- [x] Workflow files are generated for all four targets and skipped with `--no-workflows`.
- [x] Hand test recorded under **Notes**.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm registry:check
```

## Commit
`feat(registry): add agentinit-customize workflow`

## Notes
- **Decisions (2026-12-08):** id/slash `agentinit-customize`; ≤~8 questions then draft approval; ≤~300 tokens with `ALWAYS` / `NEVER` / `PREFER`. Recorded in PRD §5.5.
- **`order: 60`** so next-steps still suggest `/new-feature` (order 50) after init; customize is later in the list.
- **Hand test (Cursor, 2026-12-08):** `init --yes` on `next15-src` wrote Claude/Windsurf/Copilot customize files (Cursor deferred with Claude selected); no `argument-hint`; `--no-workflows` omitted them. Followed the skill body against this repo: read `AGENTS.md` / `ARCHITECTURE.md`, confirmed the eight questions and draft-before-write guardrails are clear; stopped before writing a `project-domain` block (no approved draft).
- E2e doctor test confirms unrecorded customize paths warn under an older cliVersion (T84).

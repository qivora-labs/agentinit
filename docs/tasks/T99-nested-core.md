# T99 · Nested Core per Package

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | T97, T98 | T101 | §5.1, §5.2, §5.4, §13 | M |

## Goal
In a monorepo, the root `AGENTS.md` holds what applies to the whole repository and each package gets its own `AGENTS.md` (plus the small entry files agents need to load it).

## Context
Owner decision (2026-12-22): nested core + root rules. Research on 2026-12-21 (summarized in PRD §7 v0.4):
- Cursor, Devin Local / Windsurf, Copilot cloud agent, and Copilot CLI load a nested `AGENTS.md` when working in that folder.
- Claude Code reads `AGENTS.md` only when there is no `CLAUDE.md`, so each package needs `<pkg>/CLAUDE.md` with `@AGENTS.md` (nested `CLAUDE.md` loads on demand; imports resolve relative to the importing file).
- Antigravity reads `AGENTS.md` in the workspace folder and its parents, not in subfolders (research 2026-12-22). A package's `AGENTS.md` loads only when that package folder is opened as the workspace; with the repository root open, Antigravity sees only the root `AGENTS.md`. No extra file helps, so this is documented, not worked around.
- VS Code's Local harness reads nested `AGENTS.md` only behind the experimental `chat.useNestedAgentsMdFiles` setting.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§5.1, §5.2).
1. **What goes where.** Recommended: root `AGENTS.md` → repository commands (root scripts), a **Packages** table (path, name, framework, one line each, linking to each package's `AGENTS.md`), and the root-level lint/format conventions. Package `AGENTS.md` → that package's commands (run through the package manager's filter form, e.g. `pnpm --filter web test`, or a script run from the package folder), conventions, architecture summary, language rules, and `scope: always` fragments.
2. **`ARCHITECTURE.md`.** Recommended: one per package (describing that package); the root gets none, since the Packages table already maps the repository.
3. **Budget.** Recommended: the always-on budget (~1,500 tokens) applies to root + one package (what an agent loads while working in that package); report the largest such pair.

## Scope
1. `src/plan/`: build root and per-package always-on cores from the monorepo profile (reuse `src/plan/core.ts`); `targets/agents-md.ts` and `targets/architecture-md.ts` take the package path.
2. `targets/claude.ts`: `<pkg>/CLAUDE.md` with the import block.
3. Token estimate for root + the largest package; review card wording.
4. No-duplication test: rule text appears in exactly one `AGENTS.md`.
5. Snapshot tests on the T97 fixture.
6. PRD §13: VS Code Local harness needs `chat.useNestedAgentsMdFiles`; recommend Copilot inline mode or document the setting (verify current VS Code docs first). Antigravity loads a package's `AGENTS.md` only when that package is the open workspace.

## Out of scope
- Scoped rules and workflows (T100).
- Prompts and the review card layout (T101).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Snapshot shows root + package `AGENTS.md` and package `CLAUDE.md`.
- [ ] Single-project output is unchanged.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(plan): write a nested AGENTS.md for each workspace package`

## Notes

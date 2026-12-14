# T91 · 0.3 Fixtures, Acceptance Tests, and Docs

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M19 — 0.3 release gate | T78, T79, T80, T82, T85, T87, T88, T89, T90 | T93 | §8.1, §8.2 | M |

## Goal
The 0.3 features work together end to end, the acceptance list covers them, and the user docs describe them in one place.

## Context
Each feature task tests its own behavior. This task covers how they combine, the docs that span several tasks, and the acceptance list in `tests/ACCEPTANCE.md` (PRD §8.1).

## Scope
1. E2E scenarios on fixtures:
   - `init` → `add` a library → `remove` it → `update`, with `doctor` clean after each step.
   - A team fragment that replaces a bundled id, then `add` / `remove` of a team id.
   - A `project-domain` block written by hand survives `update`, `add`, `remove`, and `remove --all`.
   - Copilot inline mode with the conventions section.
   - A 0.2.0 manifest (unpinned upgrade): `doctor` exits `0` with warnings only (T84, T87, T89), and `doctor --strict` exits `2`.
2. `tests/ACCEPTANCE.md`: add the 0.3 criteria and link each to its test.
3. README: a "Lifecycle" section (`add`, `remove <id>`, `update`), "Team fragments", "Customize with your agent", "`doctor` in CI" (`--format github`, `--strict`), and Copilot inline mode. Refresh the example output.
4. CONTRIBUTING: when to propose a fragment upstream vs. keep it as a team fragment.
5. PRD §13 Known Limitations: refresh for 0.3.
6. Dogfood: run `node dist/cli.js update` on this repository and record the result under **Notes**.

## Out of scope
- New behavior. Any bug found here goes back to its task or into a new task.

## Implementation notes
- Reuse `tests/e2e/project.ts` helpers.

## Acceptance criteria
- [x] All scenarios above pass.
- [x] `tests/ACCEPTANCE.md` covers 0.3.
- [x] README, CONTRIBUTING, and PRD §13 describe 0.3 accurately.
- [x] Dogfood result recorded.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm smoke
```

## Commit
`test: add 0.3 lifecycle acceptance tests and docs`

## Notes
- E2E coverage lives in `tests/e2e/lifecycle-0.3.test.ts` (combined scenarios; per-feature tests stay in their own files).
- Unpinned-upgrade simulation uses `cliVersion` `0.1.0` while `package.json` is still `0.2.0` during 0.3 development (same pattern as T84); switches to `0.2.0` once the running CLI is 0.3+.
- Dogfood (`node dist/cli.js update` on this repo, 2026-12-14): exit `0`. Created `.claude/skills/agentinit-customize/SKILL.md`, updated `AGENTS.md` with Project conventions (relative imports, dedicated `tests/`, `pnpm lint`), bumped manifest `cliVersion` `0.1.2` → `0.2.0`, fragment versions `modular`/`vitest` `1.1.0` → `1.2.0`, and recorded `copilotInline: false`. Notice: "Set up with agentinit 0.1.2 · running 0.2.0". Always-on tokens after update: 939.

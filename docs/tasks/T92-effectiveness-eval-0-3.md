# T92 · Effectiveness Eval: Conventions and Customize

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M19 — 0.3 release gate | T85, T87 | T93 | §8.3 | M |

## Goal
A go / no-go check that the two content changes reaching every project, the Project conventions section (T87) and `/agentinit-customize` (T85), help agents rather than add noise.

## Context
PRD §8.3 makes a rule-effectiveness check a release gate. The 0.1 and 0.2 evals are in `docs/evals/` (`results-v0.1.md`, `results-v0.2.md`); reuse their method. Backlog P3.4 notes the limits of a single run per cell; that harness is v0.4 work, not this task.

## Scope
1. Conventions: on a fixture with a path alias and colocated tests, run 3–4 coding tasks with and without the section. Checklist written **before** the runs: alias imports used, test placed next to the file, lint/format command named before finishing.
2. Customize: run `/agentinit-customize` once in at least two agents on a sample project; check that the agent asks before writing, stays inside the markers, and keeps the block under budget.
3. Write `docs/evals/results-v0.3.md` with the method, raw results, and a go / no-go.
4. On no-go, file the wording changes back to T87 / T85 (or a new task) and re-run.

## Out of scope
- The automated harness (backlog P3.4).

## Implementation notes
- Record the agent names and versions used for each run.

## Acceptance criteria
- [x] Checklist committed before the runs.
- [x] `docs/evals/results-v0.3.md` exists with a go decision.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`docs(evals): add 0.3 conventions and customize eval`

## Notes
- Owner decisions (2026-12-15): §8.3 pass rule adapted to ≥ 3 of 4 conventions tasks; composed TypeScript conventions fixture; fresh `init` on `next15-src` for customize; Claude seat = `claude-sonnet-5-5-high`.
- Checklist committed in `d8dbabb` before runs. Instrument retunes: `307d2eb`, `34d88be`.
- Agents: Cursor Task `grok-4.7-high`; Claude Task `claude-sonnet-5-5-high`.
- Go: conventions 3/4 (C3 lint is a 0/0 tie); customize both agents pass. Owner sign-off line in results is still blank.

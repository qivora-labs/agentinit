# T124 · Effectiveness Eval: Monorepo

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M25 — 0.5 release gate | T103 | T125 | §8.3 | M |

## Goal
A go / no-go check that the nested core and package-prefixed root rules help agents work inside one package of a monorepo.

## Context
PRD §8.3 makes a manual rule-effectiveness check a release gate (an automated harness is not planned; owner, 2026-12-21). Earlier evals are in `docs/evals/` (`results-v0.1.md` through `results-v0.4.md`); reuse their method and record agent names and versions.

## Decisions (owner, before starting)
Record the answers under **Notes**.
1. **Cells.** Recommended: (a) a monorepo cell on the T103 `pnpm-monorepo` fixture: 5 tasks that each touch one package, in two agents, with and without rules; (b) a spot check with Antigravity opened at the repository root: 3 tasks where a rule with a package-prefixed glob must load and be followed (T100).
2. **Pass bar.** Recommended: cell (a) needs fewer violations in ≥ 4 of 5 tasks (PRD §8.3); cell (b) passes when the rule is loaded and followed in ≥ 2 of 3 tasks.

## Scope
1. Checklists committed **before** the runs (for example: commands use the package filter form; package-local conventions followed; rules for one package not applied to another).
2. Runs and `docs/evals/results-v0.5.md` with the method, raw results, and a go / no-go per cell.
3. On no-go, file wording changes against the owning task (or a new task) and re-run.

## Out of scope
- An automated harness.

## Acceptance criteria
- [ ] Decisions recorded under **Notes**.
- [ ] Checklists committed before the runs.
- [ ] `docs/evals/results-v0.5.md` exists with a go decision.

## Verify
```bash
git log --oneline -- docs/evals/
```

## Commit
`docs(evals): add 0.5 effectiveness results`

## Notes

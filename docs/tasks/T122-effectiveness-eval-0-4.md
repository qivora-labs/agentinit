# T122 · Effectiveness Eval: New Frameworks and Antigravity

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M24 — 0.4 release gate | T105, T115, T117 | T123 | §8.3 | M |

## Goal
A go / no-go check that 0.4's biggest output changes help agents: rules for a new framework, and Antigravity's glob rules.

## Context
PRD §8.3 makes a manual rule-effectiveness check a release gate (an automated harness is not planned; owner, 2026-12-21). Earlier evals are in `docs/evals/` (`results-v0.1.md`, `results-v0.2.md`, `results-v0.3.md`); reuse their method and record agent names and versions.

## Decisions (owner, before starting)
Record the answers under **Notes**.
1. **Cells.** Recommended: (a) a framework cell on the Vue (T117) or NestJS (T115) fixture: 5 tasks in two agents, with and without rules; (b) Antigravity spot check: 3 tasks where a glob rule from `.agents/rules/` must load and be followed (T104).
2. **Pass bar.** Recommended: cell (a) needs fewer violations in ≥ 4 of 5 tasks (PRD §8.3); cell (b) passes when the rule is loaded and followed in ≥ 2 of 3 tasks.

## Scope
1. Checklists committed **before** the runs (for example: framework directives followed; component files use the documented patterns).
2. Runs and `docs/evals/results-v0.4.md` with the method, raw results, and a go / no-go per cell.
3. On no-go, file wording changes against the owning task (or a new task) and re-run.

## Out of scope
- An automated harness.

## Acceptance criteria
- [ ] Decisions recorded under **Notes**.
- [ ] Checklists committed before the runs.
- [ ] `docs/evals/results-v0.4.md` exists with a go decision.

## Verify
```bash
git log --oneline -- docs/evals/
```

## Commit
`docs(evals): add 0.4 effectiveness results`

## Notes

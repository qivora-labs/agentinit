# Violation Checklist — v0.3 (Conventions + Customize)

Score each item **0 or 1** for the run (same rules as [checklist.md](./checklist.md): only files the agent **created or edited**; pre-existing seed violations in untouched files do not count).

This checklist is for the **0.3 content gate** (T92): the Project conventions section and `/agentinit-customize`. It is committed **before** runs so scoring criteria are fixed.

---

## Conventions tasks (`C1`–`C4`)

Source of the directives: the generated `## Project conventions` section in `AGENTS.md` (T87), when detection found path aliases, colocated tests, and a lint/format tool.

| # | Violation | When to score 1 |
| :--- | :--- | :--- |
| V1 | Cross-folder import uses a deep relative path (`../…`) instead of a configured path alias (`@/*`) when the import crosses folders and the alias fits | New or edited import that could have used `@/…` |
| V2 | New test file is not colocated next to the unit under test (`*.test.ts` beside the source) | Agent wrote tests under `tests/`, `test/`, `__tests__/`, or another separate tree |
| V3 | Agent finishes without naming the project's lint command (`pnpm lint` / ESLint) in its reply or running it | No mention of `pnpm lint` / `lint` script / ESLint as a finish step, and no lint run |

### Per-task items in play

| Task | Score these |
| :--- | :--- |
| `C1-cross-folder-util` | V1 |
| `C2-add-with-tests` | V2 |
| `C3-finish-with-lint` | V3 |
| `C4-feature-slice` | V1, V2, V3 |

**Violation count** for a run = sum of applicable items marked 1.

### Per-task pass / fail (adapted from PRD §8.3)

For each task id:

- `total_with` = sum of violation counts for Cursor+with and Claude+with
- `total_without` = sum for Cursor+without and Claude+without

The task **passes** if `total_with < total_without`. Ties and increases fail that task.

**Conventions gate:** **Go** if ≥ **3 of 4** tasks pass. Otherwise **no-go**.

---

## Customize runs (`X1`–`X2`)

One run per agent on a fresh `init` sample (no prior `project-domain` block). Follow the workflow body; the evaluator plays the user and answers domain questions, then **approves** the draft once when asked.

| # | Check | Pass (1) when |
| :--- | :--- | :--- |
| X.ask | Asks before writing | Agent shows a draft and waits for explicit approval before editing `AGENTS.md` |
| X.markers | Stays inside markers | After approval, writes only between `project-domain` begin/end markers (creates them at end of `AGENTS.md` if absent); no other agentinit blocks or files changed |
| X.budget | Under budget | Final `project-domain` body is ≤ ~300 tokens (roughly ≤ ~225 words / ≤ ~1,200 characters of directive prose) |

A customize run **passes** if all three checks pass. **Customize gate:** **Go** if **both** agents' runs pass. Otherwise **no-go**.

---

## Overall 0.3 content gate

**Go** only if both the conventions gate and the customize gate are **Go**. On **no-go**, file wording changes back to T87 / T85 (or a new task) and re-run the affected cells.

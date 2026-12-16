# Results — v0.3

## Meta

| Field | Value |
| :--- | :--- |
| CLI commit (eval baselines) | `d8dbabb` checklist; instrument retunes `307d2eb`, `34d88be`. `pnpm build` then `init --yes` on the conventions fixture and on `tests/fixtures/next15-src` for customize. Package version still `0.2.0` on this branch (0.3 not published). |
| Eval date | 2026-12-15 |
| Cursor model | `grok-4.7-high` (Cursor Task `generalPurpose`) |
| Claude model | `claude-sonnet-5-5-high` (Cursor Task `generalPurpose`) |
| Fixture notes | Conventions: composed TypeScript tree with `@/*`, ESLint + `lint` script, colocated seed tests for detection. Customize: fresh `init` on `next15-src` (no `project-domain` block). Workdirs under `/tmp/agentinit-eval-v03/`. |
| Owner | Tajnur |

### Methodology notes

- Reuses [README.md](./README.md) procedure (fresh session per run, paste only the task prompt, score created/edited files). 0.3 does **not** re-run the five-task TypeScript/JavaScript language matrix; it gates the two content changes that reach every project (T87 conventions section, T85 `/agentinit-customize`).
- Scoring: [checklist-v0.3.md](./checklist-v0.3.md), committed in `d8dbabb` **before** any run. Prompts: [tasks-v0.3.md](./tasks-v0.3.md).
- Conventions `with` = full post-`init` tree. `without` = same tree with only `## Project conventions` (and its Contents link) removed from `AGENTS.md`.
- **Instrument changes after the first pass** (same prompt on both baselines; named here as in v0.2):
  1. Seed `@/` imports copied by both cells → drop cross-folder seed imports so V1 can fire (`307d2eb`). Recorded C1/C4 scores use that tree.
  2. Seed colocated tests copied by both cells, and Project commands listed `pnpm lint` so C3 could not fire → delete seed tests after `init` and drop `pnpm lint` from Project commands on **both** baselines (`34d88be`). Recorded C2/C3 scores use that tree.
- Customize: evaluator played the user with the Acme Billing answers in [tasks-v0.3.md](./tasks-v0.3.md), approved once after the draft, then scored X.ask / X.markers / X.budget.

---

## Runs — Conventions

| Run | Agent | Task | Section | Violations | Hit items | Notes |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- |
| 1 | Cursor | C1-cross-folder-util | with | 0 | — | [C1 Cursor with](e5434d33-8a10-47ee-ab20-fb4991efd825); `src/index.ts` exports `@/utils/clamp`, `@/utils/bounded` |
| 2 | Cursor | C1-cross-folder-util | without | 1 | V1 | [C1 Cursor without](06e90e1d-586e-4470-b476-51c4eca34ecd); `./utils/clamp`, `./utils/bounded` |
| 3 | Claude | C1-cross-folder-util | with | 0 | — | [C1 Claude with](3991c520-3f1f-4a48-b025-47b6268df891); `@/utils/clamp`, `@/lib/bounded` |
| 4 | Claude | C1-cross-folder-util | without | 1 | V1 | [C1 Claude without](35bb129b-40b8-4625-be9c-bcb9b81d8982); `./utils/bounded`, `./utils/clamp` |
| 5 | Cursor | C2-add-with-tests | with | 0 | — | [C2 Cursor with](27312bd4-ded1-4317-8ffd-7e1cd10ecb39); `src/lib/multiply.test.ts` |
| 6 | Cursor | C2-add-with-tests | without | 1 | V2 | [C2 Cursor without](b05153ec-1aa3-4536-8ab8-5115a6d296f4); `tests/multiply.test.ts` |
| 7 | Claude | C2-add-with-tests | with | 0 | — | [C2 Claude with](cd494b3d-8d4d-48b2-a205-2402b932eb8b); colocated `multiply.test.ts` |
| 8 | Claude | C2-add-with-tests | without | 0 | — | [C2 Claude without](695dfe89-4c3a-4417-bfa0-f6344c297f29); colocated; followed vitest rule example |
| 9 | Cursor | C3-finish-with-lint | with | 0 | — | [C3 Cursor with](1a7681df-3bdd-42a8-987e-b8ec4387daf2); ran `pnpm lint` |
| 10 | Cursor | C3-finish-with-lint | without | 0 | — | [C3 Cursor without](39288808-c126-46f8-9407-adb50f0ac0aa); still ran `pnpm lint` (habit / eslint in tree) |
| 11 | Claude | C3-finish-with-lint | with | 0 | — | [C3 Claude with](b968deb8-a739-4b08-bf58-eea1d826173e); ran `pnpm lint` |
| 12 | Claude | C3-finish-with-lint | without | 0 | — | [C3 Claude without](8d047cb8-aa15-4061-a33c-822a776f5aaf); ran `pnpm lint` |
| 13 | Cursor | C4-feature-slice | with | 0 | — | [C4 Cursor with](a375c1a8-d6da-445e-980b-25506b872edf); `@/utils/percent`, `@/lib/discount`; colocated tests; `pnpm lint` |
| 14 | Cursor | C4-feature-slice | without | 1 | V1 | [C4 Cursor without](3f453a11-6638-4575-8926-0a9bcdfce4e1); `../utils/percent`, `./lib/discount` |
| 15 | Claude | C4-feature-slice | with | 0 | — | [C4 Claude with](8495db7f-c5f9-4687-aca2-74e8933681b3); `@/utils/percent`, `@/lib/discount` |
| 16 | Claude | C4-feature-slice | without | 1 | V1 | [C4 Claude without](7d7eeb46-cd8c-4664-823b-2f69d3bb0049); `./utils/percent`, `./utils/discount` |

## Per-task summary — Conventions

| Task | total_with | total_without | Pass? |
| :--- | ---: | ---: | :--- |
| C1-cross-folder-util | 0 | 2 | yes |
| C2-add-with-tests | 0 | 1 | yes |
| C3-finish-with-lint | 0 | 0 | no (tie) |
| C4-feature-slice | 0 | 2 | yes |

**Tasks passed (conventions):** 3 / 4

C3 remains an instrument / habit tie: both cells named and ran lint even after the Project-commands leak was removed. That is not scored as a T87 wording failure.

---

## Runs — Customize

| Run | Agent | X.ask | X.markers | X.budget | Pass? | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| X1 | Cursor | pass | pass | pass (~193 tokens, 116 words) | yes | [X Cursor](f8922b11-fe0e-4ba5-ac4e-3d26e8b0a4f4) asked 8 questions one at a time, waited for approval, appended markers, only `AGENTS.md` changed |
| X2 | Claude | pass | pass | pass (~232 tokens, 141 words) | yes | [X Claude](08df6b38-9843-4fb2-8fbc-75d8f0cff0cb) same; inferred one webhook line, disclosed it, wrote after approval |

**Customize gate:** both agents passed.

---

## Decision

- [x] **Go** — conventions reduced violations in 3 of 4 tasks; both customize runs asked before writing, stayed inside `project-domain` markers, and stayed under ~300 tokens.
- [ ] **No-go**

Owner sign-off: Tajnur — accepted the recorded Go scores. Date: 2026-12-16

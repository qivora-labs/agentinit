# T106 · Content: Jest

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T121 | §4.2, §8.2, §9 | M |

## Goal
Projects that test with Jest get version-aware Jest rules, the same way Vitest projects get `vitest`.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22). Jest is the most common test runner the registry doesn't cover. Today a Jest project gets no test rules, and `/write-tests` falls back to generic guidance. `registry/libraries/vitest.md` is the closest model (globs, Boundary, Contract). PRD §3.5: detected packages are always honored, so a project with both Jest and Vitest gets both.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§9 coverage note).
1. **Range and ids.** Recommended: one `jest` id covering the current and previous Jest majors at task time (check the release notes for differences in config, fake timers, and ESM; split into `jest-<major>` only if directives differ).
2. **Globs.** Recommended: the `vitest` glob list plus `**/__tests__/**/*.ts`; keep the joined Windsurf string under 12,000 characters with `allowJs` expansion.
3. **`conflictsWith`.** Recommended: `vitest` (manual selection only; detection still honors both).
4. **Module system.** Recommended: one directive on ESM vs. CommonJS test setup that reads `{{moduleSystem}}` facts only through the language rules (no new placeholder).

## Scope
1. `registry/libraries/jest.md` with Boundary, Directives, a TypeScript and a JavaScript Contract, `sources`, and `verifiedAt` (Content Tasks checklist in `docs/tasks/README.md`).
2. Fixture `tests/fixtures/jest-ts` (TypeScript + Jest, no framework); e2e `init --yes` selects `jest`.
3. `src/ui/catalog.ts`: add `jest` to **Testing**.
4. PRD §4.2 tree, §8.2 fixtures, §9 coverage note; README coverage table.
5. `minor` changeset (new coverage).

## Out of scope
- Changes to `vitest` other than adding `conflictsWith: [jest]` if Decision 3 is accepted.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects `jest`; `pnpm registry:check` passes; human review recorded in **Notes**.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add jest coverage`

## Notes

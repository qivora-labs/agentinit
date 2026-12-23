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
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] The fixture selects `jest`; `pnpm registry:check` passes; human review recorded in **Notes**.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add jest coverage`

## Notes
**Decided (owner, 2026-12-23):** all four recommendations accepted.
1. **Range and ids:** one `jest` id, `appliesTo: jest ">=29"`. On 2026-12-23 npm `latest` is 30.5.2, so the span is Jest 29–30. The 29→30 upgrade guide changes nothing the directives rely on: alias matchers were removed (the rule names only canonical matchers, valid in both), and ES module mocking (`--experimental-vm-modules` + `jest.unstable_mockModule`) is the same in both.
2. **Globs:** the `vitest` list plus `**/__tests__/**/*.ts` and `**/__tests__/**/*.tsx` (Jest's default `testMatch` treats every file under `__tests__` as a test, including `.tsx`; the `.tsx` pattern was added after review). `jest` + `allowJs` is now the widest glob case; `tests/plan/language-globs.test.ts` checks it stays under 12,000 characters for Cursor, Windsurf, and Copilot.
3. **`conflictsWith`:** `jest` ↔ `vitest`, both directions. Detection still selects both (e2e: both packages installed). `vitest`'s `version` was not bumped: `conflictsWith` changes no generated output, and a bump would show existing users a rule update with no content change.
4. **Module system:** one directive says to write tests in the module system the project's tests already use (named by the JavaScript language rules), and never to edit the Jest config or test script to switch. A second directive covers native ES modules (`jest.unstable_mockModule`, then `await import()`). No new placeholder.

**Implementation:** the JavaScript Contract is CommonJS (Jest's default transform target) with a commented ES module snippet; the TypeScript Contract imports from `@jest/globals`. Fixture `jest-ts` keeps Jest config in `package.json` (a root `jest.config.js` would count as a root JavaScript file) and ships a fake `node_modules/@jest/globals` with minimal types so the repo typecheck passes. `write-tests` was not changed (out of scope); it already defers to "the test library named by the active rules".

**Human review:** owner reviewed `registry/libraries/jest.md` (Boundary, Directives, both Contracts, `sources`) and approved it on 2026-12-23. Review follow-up (owner, 2026-12-24): added the `**/__tests__/**/*.tsx` glob and a comment on the TypeScript Contract's `@jest/globals` import so it matches the import directive.

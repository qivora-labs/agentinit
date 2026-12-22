# T112 · Content: Redux Toolkit

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T121 | §4.2, §8.2, §9 | M |

## Goal
React projects that use Redux Toolkit get rules for slices, typed hooks, the store, and RTK Query.

## Context
Approved for 0.4 (owner, 2026-12-22; also listed in PRD §7 v0.4). `zustand` is the only client-state fragment today; Redux Toolkit is the other common choice in React apps.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Range.** Recommended: `redux-toolkit` for `@reduxjs/toolkit >=2` (current major; check whether the previous major still needs coverage under PRD §9).
2. **Detection.** Recommended: `["@reduxjs/toolkit", "react-redux"]` (both present in React apps).
3. **RTK Query vs TanStack Query.** Recommended: RTK Query directives apply only when the project already uses `createApi`; no `conflictsWith: tanstack-query` (detection honors both).
4. **Globs.** Recommended: `{{src}}**/store/**/*.ts`, `{{src}}**/*Slice.ts`, `{{src}}**/*.slice.ts`, `{{src}}**/features/**/*.ts`, `{{src}}**/services/**/*.ts` (and `.tsx` where hooks live); `scope: auto`.

## Scope
1. `registry/libraries/redux-toolkit.md` with dual Contracts, `sources`, `verifiedAt`, and `compatibleWith` listing the React frameworks (`nextjs-*`, `react-vite`, `react-vite-18`).
2. Fixture: React + Vite + Redux Toolkit; e2e selects `redux-toolkit`.
3. `src/ui/catalog.ts`: **State & Data**.
4. PRD §4.2, §8.2, §9; README.
5. `minor` changeset.

## Out of scope
- Plain `redux` without the toolkit.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects `redux-toolkit`; `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add redux toolkit coverage`

## Notes

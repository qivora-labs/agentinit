# T118 · Content: Angular

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M23 — Coverage: frameworks | T114 | T121 | §4.2, §8.2, §9 | M |

## Goal
Angular projects get framework rules for standalone components, signals, built-in control flow, dependency injection, and templates.

## Context
Approved for 0.4 (owner, 2026-12-22; also in PRD §7 v0.4). Angular ships a major every six months and its defaults move with each one (zoneless change detection, signal APIs), so PRD §9's "current and previous major" policy applies with care. Templates live in `.html` files next to `.component.ts` files; T114 makes `html` fences valid. Angular's `src/app/` folder shares a name with Next.js `app/`; Next router detection only applies when a Next fragment is suggested, but the architecture inference should be checked on the fixture.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Ids and ranges.** Recommended: `angular` for the current major at task time and `angular-<previous>` only where directives differ (check the update guide for defaults such as zoneless and signal inputs).
2. **TypeScript-only.** Recommended: yes (`<!-- agentinit:typescript-only -->`); Angular requires TypeScript.
3. **Globs.** Recommended: `{{src}}app/**/*.component.ts`, `{{src}}app/**/*.component.html`, `{{src}}app/**/*.service.ts`, `{{src}}app/**/*.routes.ts`, `{{src}}app/**/*.ts`; `scope: auto`; `moduleSystem: esm`.
4. **Layout.** Recommended: an optional `## Map` for `ARCHITECTURE.md` (`app/core/`, `app/shared/`, `app/features/`) and a fixture check that `inferArchitecture` doesn't report a misleading architecture.

## Scope
1. `registry/frameworks/angular.md` (and sibling if accepted) with `ts` and `html` Contract fences, `sources`, `verifiedAt`.
2. Add `angular` to `compatibleWith` of `tailwind` and `tailwind-3` (if it exists).
3. Fixture `angular-ts`; e2e selects `angular`.
4. `src/ui/catalog.ts`: **Web frontend**.
5. PRD §4.2, §8.2, §9; README.
6. `minor` changeset.

## Out of scope
- NgModule-based apps beyond "prefer standalone in new code"; Angular Universal / SSR beyond one directive.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects `angular`; `ARCHITECTURE.md` reflects Angular folders.
- [ ] `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add angular coverage`

## Notes

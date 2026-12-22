# T109 · Content: Vite

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T115, T117, T119, T120, T121 | §4.4, §8.2, §9 | M |

## Goal
Any project built with Vite gets rules for Vite itself (config, environment variables, static assets, dev proxy), not only React + Vite projects.

## Context
Approved for 0.4 (owner, 2026-12-22). Vite guidance lives inside `react-vite` and `react-vite-18`, which need React. Vanilla TypeScript, Vue (T117), and Svelte (T119) projects also run on Vite. SvelteKit lists `vite` in `package.json` but replaces Vite's env handling with `$env/*` modules, so generic Vite env guidance would be wrong there.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§4.4 if the schema changes).
1. **Fragment shape.** Recommended: a `vite` **library** fragment (`detect: vite`, no `compatibleWith`, so a vanilla Vite project with no framework still gets it), covering the current and previous Vite majors at task time.
2. **Overlap with `react-vite` / `react-vite-18`.** Recommended: move Vite-generic directives (`import.meta.env`, `VITE_` prefix exposure, `public/` vs imported assets) into `vite`; the React fragments keep React-specific guidance. Bump their versions.
3. **Frameworks that replace Vite behavior** (SvelteKit, and any other at task time). Recommended: add an optional frontmatter field `skipWith: [<framework ids>]` (additive schema change, PRD §4.4): the fragment is not suggested when one of those frameworks is selected. `vite` sets `skipWith: [sveltekit]`. `check-registry` validates the ids. Alternative: accept overlap and let the SvelteKit fragment contradict it (not recommended).

## Scope
1. `registry/libraries/vite.md` with dual Contracts, `sources`, `verifiedAt`.
2. `react-vite` and `react-vite-18` trimmed per Decision 2 (no-duplication test).
3. `skipWith` in `src/registry/schema.ts`, `suggestFragments`, and `check-registry` (if accepted), with unit tests; team fragments may use it.
4. Fixtures: a vanilla Vite TypeScript fixture selects `vite`; `vite-react` selects `react-vite` and `vite`.
5. `src/ui/catalog.ts`: a **Build tooling** library group.
6. PRD §4.2, §4.4, §8.2, §9; README.
7. `minor` changeset (new coverage; changed output for React + Vite projects).

## Out of scope
- Vite plugins for specific frameworks (covered by those frameworks' fragments).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Vanilla Vite and React + Vite fixtures select the expected ids with no duplicated directives.
- [ ] `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add vite coverage`

## Notes

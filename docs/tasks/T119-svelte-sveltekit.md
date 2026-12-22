# T119 · Content: Svelte and SvelteKit

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M23 — Coverage: frameworks | T114, T109 | T121 | §4.2, §8.2, §9 | L |

## Goal
Svelte projects get rules for components and runes, and SvelteKit projects additionally get rules for routing, `load` functions, form actions, and `$env` modules.

## Context
Approved for 0.4 (owner, 2026-12-22). Svelte 5 replaced stores-in-components and `export let` with runes; Svelte 4 guidance is different. A SvelteKit project's `package.json` lists `svelte`, `@sveltejs/kit`, and `vite`; SvelteKit replaces Vite's env handling with `$env/*`, so `vite` (T109) must not be suggested there (`skipWith: [sveltekit]`). T114 adds `.svelte` fences and layout detection.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Ids.** Recommended: two framework fragments that coexist: `svelte` (components, runes, `.svelte.ts` modules; `detect: svelte`; `appliesTo: { svelte: ">=5" }`) and `sveltekit` (`detect: @sveltejs/kit`; `requires: [svelte]`). A plain Svelte + Vite app gets `svelte` and `vite`; a SvelteKit app gets `svelte` and `sveltekit`.
2. **Svelte 4.** Recommended: not covered (notice), unless npm data at task time shows it is still common.
3. **Globs.** Recommended: `svelte` → `{{src}}**/*.svelte`, `{{src}}**/*.svelte.ts`; `sveltekit` → `src/routes/**/+page.ts`, `+page.server.ts`, `+layout.ts`, `+layout.server.ts`, `+server.ts`, `src/hooks.server.ts`, `src/lib/server/**/*.ts`; both `scope: auto`; `moduleSystem: esm`.
4. **Two frameworks selected at once.** Recommended: confirm the resolver, summary card, and `ARCHITECTURE.md` handle `svelte` + `sveltekit` like Next.js App + Pages (both listed); fix display only if needed.

## Scope
1. `registry/frameworks/svelte.md` and `registry/frameworks/sveltekit.md` with `svelte` Contract fences (TypeScript and JavaScript), `sources`, `verifiedAt`, and a SvelteKit `## Map` (`routes/`, `lib/`, `lib/server/`).
2. `vite` gets `skipWith: [sveltekit]` (if T109's field exists; otherwise record the overlap in **Notes** for T121).
3. Add both ids to `compatibleWith` of `tailwind` and `tailwind-3` (if it exists).
4. Fixtures `svelte-vite-ts` and `sveltekit-ts`; e2e selects the expected sets.
5. `src/ui/catalog.ts`: **Web frontend** (`svelte`), **Full-stack web** (`sveltekit`).
6. PRD §4.2, §8.2, §9; README.
7. `minor` changeset.

## Out of scope
- Svelte 4 and Sapper.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Svelte + Vite selects `svelte` and `vite`; SvelteKit selects `svelte` and `sveltekit` and not `vite`.
- [ ] `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add svelte and sveltekit coverage`

## Notes

# T117 · Content: Vue.js

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M23 — Coverage: frameworks | T114, T109 | T121 | §4.2, §8.2, §9 | M |

## Goal
Vue 3 projects built with Vite get framework rules for single-file components, the Composition API, props and emits typing, and composables.

## Context
Approved for 0.4 (owner, 2026-12-22): Vue.js only; Nuxt stays in the backlog. T114 adds `.vue` Contract fences and `.vue` layout detection. Vite-generic guidance comes from `vite` (T109).

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Id, detection, and range.** Recommended: `vue-vite` with `detect.packages: ["vue", "vite"]` and `appliesTo: { vue: ">=3.5" }` (or the floor the directives need at task time). Vue 2 is end-of-life and not covered. A Nuxt project (no `vite` in `package.json`) is not matched; verify.
2. **State and routing.** Recommended: one directive each for Pinia and Vue Router when present, without separate fragments in 0.4.
3. **Globs.** Recommended: `{{src}}**/*.vue`, `{{src}}composables/**/*.ts`, `{{src}}**/use*.ts`; `scope: auto`; `moduleSystem: esm`.

## Scope
1. `registry/frameworks/vue-vite.md` with `vue` Contract fences (TypeScript and JavaScript `<script setup>` variants), `sources`, `verifiedAt`, and an optional `## Map` (`components/`, `composables/`, `views/`, `router/`, `stores/`).
2. Add `vue-vite` to `compatibleWith` of `tailwind` and `tailwind-3` (if it exists).
3. Fixtures `vue-vite-ts` and `vue-vite-js`; e2e selects `vue-vite` and `vite`.
4. `src/ui/catalog.ts`: **Web frontend**.
5. PRD §4.2, §8.2, §9; README.
6. `minor` changeset.

## Out of scope
- Nuxt, Vue 2, Options API guidance beyond "prefer Composition API in new code".

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] TypeScript and JavaScript fixtures select `vue-vite` with the matching Contract fence.
- [ ] `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add vue coverage`

## Notes

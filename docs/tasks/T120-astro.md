# T120 · Content: Astro

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M23 — Coverage: frameworks | T114, T109 | T121 | §4.2, §8.2, §9 | M |

## Goal
Astro projects get framework rules for `.astro` components, islands and `client:*` directives, content collections, and server endpoints / actions.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22). Astro projects can include React, Vue, or Svelte components through integrations; those packages may be present without `vite` in `package.json`. T114 adds `.astro` fences and layout detection.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Range.** Recommended: `astro` for the current major at task time; previous major only if directives differ (content layer, actions).
2. **Integrations.** Recommended: check on fixtures whether an Astro + React project also selects `react-vite` (it should not if `vite` is absent) or `vite` (add `skipWith: [astro]` to `vite` if it does).
3. **Globs.** Recommended: `src/**/*.astro`, `src/pages/**/*.ts`, `src/content.config.ts`, `src/actions/**/*.ts`, `astro.config.mjs`, `astro.config.ts`; `scope: auto`; `moduleSystem: esm`.

## Scope
1. `registry/frameworks/astro.md` with `astro` Contract fences (TypeScript and JavaScript frontmatter variants), `sources`, `verifiedAt`, and a `## Map` (`pages/`, `layouts/`, `components/`, `content/`).
2. Add `astro` to `compatibleWith` of `tailwind` and `tailwind-3` (if it exists).
3. Fixtures `astro-ts` and `astro-react-ts`; e2e selects the expected sets.
4. `src/ui/catalog.ts`: **Full-stack web**.
5. PRD §4.2, §8.2, §9; README.
6. `minor` changeset.

## Out of scope
- Starlight and other Astro themes.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Fixtures select `astro` with no unintended React/Vite fragments.
- [ ] `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add astro coverage`

## Notes

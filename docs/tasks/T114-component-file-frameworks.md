# T114 · Support for Component-File Frameworks

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M23 — Coverage: frameworks | — | T117, T118, T119, T120 | §3.3, §4.4, §5.4 | M |

## Goal
The registry, detection, and plan handle frameworks whose components live in `.vue`, `.svelte`, `.astro`, or Angular `.html` template files, so the framework content tasks only add Markdown and fixtures.

## Context
Approved for 0.4 (owner, 2026-12-22): Vue (T117), Angular (T118), Svelte & SvelteKit (T119), Astro (T120). Today:
- `src/plan/language-globs.ts` rewrites only `.ts` / `.tsx` endings, so other extensions should pass through unchanged (untested).
- `check-registry` requires a `ts`/`tsx` Contract fence plus a `js`/`jsx` fence or the `<!-- agentinit:typescript-only -->` marker. Component examples need `vue`, `svelte`, `astro`, or `html` fences.
- `BUNDLER_FRAMEWORK_IDS` in `src/plan/placeholders.ts` is a hard-coded list of frameworks treated as ES modules (`{{moduleSystem}}`).
- `srcDir` detection counts only `.ts` / `.tsx` / `.js` / `.jsx` / `.mjs` / `.cjs` files (PRD §3.3), and the conventions import scan reads only those.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§3.3, §4.4).
1. **Contract fences.** Recommended: a `vue`, `svelte`, or `astro` fence counts as a TypeScript example when its `<script>` has `lang="ts"` and as a JavaScript example otherwise; the plan keeps the fence that matches the project language, as with `ts` / `js`. `html` fences (Angular templates) are language-neutral and always kept.
2. **ESM frameworks.** Recommended: replace `BUNDLER_FRAMEWORK_IDS` with an optional framework frontmatter field `moduleSystem: esm` (additive schema change; team fragments may use it). Set it on the five existing ids in the same PR.
3. **Layout and conventions.** Recommended: count `.vue`, `.svelte`, and `.astro` files for `srcDir` detection. Leave the conventions import scan on script files only in 0.4 (note it in PRD §13).

## Scope
1. Tests proving non-TypeScript extensions pass through `expandLanguageGlobs` for every language.
2. `src/registry/check.ts` and the plan's fence selection per Decision 1, with tests.
3. `moduleSystem` frontmatter per Decision 2: schema, `check-registry`, placeholder rendering; existing output byte-identical.
4. `src/detect/layout.ts` per Decision 3.
5. `docs/fragment-template.md` and `.cursor/rules/registry-content.mdc`: how to write component-file Contracts.
6. PRD §3.3, §4.4, §13.

## Out of scope
- The framework fragments themselves (T117–T120).
- Nuxt, Expo, and other frameworks not approved for 0.4.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] A sample fragment with a `vue` Contract passes `check-registry` and renders the matching fence for TypeScript and JavaScript profiles.
- [ ] Existing snapshots are unchanged.
- [ ] No changeset unless output changes (it should not).

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): support component-file framework contracts`

## Notes

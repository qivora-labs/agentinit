# T107 · Content: Tailwind CSS v3

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T121 | §3.3, §4.2, §8.2, §9 | M |

## Goal
Projects on Tailwind CSS v3 get rules for v3 (JavaScript config, `@tailwind` directives, `content` paths) instead of the *"tailwindcss@3 detected — no matching rules yet."* notice.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22). `registry/libraries/tailwind.md` covers `tailwindcss >=4` (CSS-first config). v3 guidance differs (config file, `content` globs, plugin setup), so per PRD §9 this is a new id. The `tailwind-v3` fixture and PRD §3.3 / §8.1 use v3 as the example of an unsupported version; both need a new example.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Id and range.** Recommended: `tailwind-3` with `appliesTo: { tailwindcss: ">=3.4 <4" }` (3.4 is the last v3 line). Older 3.x stays unsupported with the notice.
2. **New "unsupported version" example** for PRD §3.3, §3.6, §8.1, and the fixture. Recommended: Tailwind v2 (`tailwindcss@2`), or another package that still has no matching range at task time.
3. **Globs.** Recommended: the `tailwind` list plus `tailwind.config.js`, `tailwind.config.ts`, `tailwind.config.cjs`, `tailwind.config.mjs` (no braces).

## Scope
1. `registry/libraries/tailwind-3.md` with the same `compatibleWith` as `tailwind`, plus every framework id added in 0.4 that has landed (later framework tasks add themselves to both Tailwind fragments).
2. Fixture: rename or replace `tailwind-v3` with a React + Vite + Tailwind 3.4 fixture that selects `tailwind-3`; keep an unsupported-version fixture per Decision 2.
3. `check-registry` overlap rules pass for the two Tailwind siblings.
4. `src/ui/catalog.ts`: add to **Styling & UI**.
5. PRD §3.3, §3.6, §4.2, §8.1, §8.2, §9; README coverage table.
6. `minor` changeset.

## Out of scope
- Changes to `tailwind` (v4) guidance.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] A Tailwind 3.4 project selects `tailwind-3`; an unsupported version still gets the notice.
- [ ] `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add tailwind css v3 coverage`

## Notes

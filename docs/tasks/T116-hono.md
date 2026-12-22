# T116 · Content: Hono

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M23 — Coverage: frameworks | — | T121 | §4.2, §8.2, §9 | M |

## Goal
Hono projects get framework rules for routing, middleware, validation, typed RPC clients, and runtime adapters.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22). Hono runs on Cloudflare Workers, Bun, Deno, and Node (`@hono/node-server`). Its weekly downloads are inflated by transitive installs, so a fixture should look like a real app.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Range.** Recommended: `hono` for the current `hono` major at task time.
2. **Runtime guidance.** Recommended: runtime-neutral directives only. A fragment body can't vary by detected package, so the adapter rule stays generic ("use the adapter for the runtime in `package.json`") instead of adding one fragment per runtime.
3. **Globs.** Recommended: `{{src}}index.ts`, `{{src}}app.ts`, `{{src}}routes/**/*.ts`, `{{src}}middleware/**/*.ts`, `{{src}}**/*.route.ts`; `scope: auto`; `moduleSystem: esm` if T114 has landed (Hono is ESM-first; verify).

## Scope
1. `registry/frameworks/hono.md` with dual Contracts, `sources`, `verifiedAt`.
2. Fixture `hono-node-ts`; e2e selects `hono`.
3. `src/ui/catalog.ts`: **Backend / API**.
4. PRD §4.2, §8.2, §9; README.
5. `minor` changeset.

## Out of scope
- Hono JSX / HonoX pages.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects `hono`; `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add hono coverage`

## Notes

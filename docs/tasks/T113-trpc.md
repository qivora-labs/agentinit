# T113 · Content: tRPC

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T121 | §4.2, §8.2, §9 | M |

## Goal
Projects that use tRPC get rules for routers, procedures, input validation, context, and the client.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22). tRPC runs on Next.js, Express, Fastify, Hono, and standalone servers. Input validation usually uses Zod (T108). The client integration changed between majors (TanStack Query integration).

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Range.** Recommended: `trpc` for the current `@trpc/server` major at task time; add a previous-major sibling only if it is still common on npm and the directives differ.
2. **Detection.** Recommended: `["@trpc/server"]`. Client-only directives apply when `@trpc/client` or the TanStack integration is present; keep them in the same fragment under a clearly labelled section.
3. **`compatibleWith`.** Recommended: none (works with or without a framework).
4. **Globs.** Recommended: `{{src}}**/trpc/**/*.ts`, `{{src}}**/routers/**/*.ts`, `{{src}}**/*.router.ts`, `{{src}}server/api/**/*.ts`; `scope: auto`.

## Scope
1. `registry/libraries/trpc.md` with dual Contracts, `sources`, `verifiedAt`.
2. Fixture: Next.js App Router + tRPC + Zod; e2e selects `trpc` (and `zod` once T108 lands).
3. `src/ui/catalog.ts`: **State & Data** (or a new **APIs** group).
4. PRD §4.2, §8.2, §9; README.
5. `minor` changeset.

## Out of scope
- Other RPC libraries (oRPC, ts-rest).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects `trpc`; `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add trpc coverage`

## Notes

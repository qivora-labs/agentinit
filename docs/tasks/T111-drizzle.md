# T111 · Content: Drizzle ORM

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T121 | §4.2, §8.2, §9 | M |

## Goal
Projects that use Drizzle ORM get rules for schema files, queries, migrations with drizzle-kit, and transactions.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22). Drizzle and Prisma (T110) are the two most common TypeScript ORMs; a project rarely uses both.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Range.** Recommended: `drizzle` for the current stable `drizzle-orm` line at task time. If a 1.0 release is out with breaking changes, cover 1.x and the last 0.x line as siblings only if directives differ.
2. **Detection.** Recommended: `detect.packages: ["drizzle-orm"]`.
3. **Globs.** Recommended: `drizzle.config.ts`, `{{src}}**/db/**/*.ts`, `{{src}}**/schema.ts`, `{{src}}**/schema/**/*.ts`, `drizzle/**/*.sql`; `scope: auto`.
4. **`conflictsWith`.** Recommended: `prisma` (manual selection only).
5. **Safety.** Same as T110: no destructive or remote database commands.

## Scope
1. `registry/libraries/drizzle.md` with dual Contracts, `sources`, `verifiedAt`.
2. Fixture: Hono or Express + Drizzle; e2e selects `drizzle`.
3. `src/ui/catalog.ts`: **Database** group.
4. PRD §4.2, §8.2, §9; README.
5. `minor` changeset.

## Out of scope
- Database-specific drivers beyond what the directives need.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects `drizzle`; `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add drizzle orm coverage`

## Notes

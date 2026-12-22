# T110 · Content: Prisma

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T121 | §4.2, §8.2, §9 | M |

## Goal
Projects that use Prisma get rules for the schema, the client, migrations, and data access.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22). No data-layer fragment exists yet. Prisma's latest major changed the generator, output location, and driver setup, so version-split guidance is likely (PRD §9).

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Ids and ranges.** Recommended: `prisma` for the current major at task time and a `prisma-<previous major>` sibling if directives differ (generator, `prisma.config.ts`, driver adapters). Check the upgrade guide.
2. **Detection.** Recommended: `detect.packages: ["prisma"]` (the CLI is present in every Prisma project; verify that `@prisma/client` is still required by the current major before adding it).
3. **Globs.** Recommended: `prisma/**/*.prisma`, `prisma.config.ts`, `{{src}}**/db/**/*.ts`, `{{src}}lib/prisma.ts`, `{{src}}**/*.repository.ts`; `scope: auto`.
4. **Safety.** Recommended: directives never tell the agent to run `migrate reset`, `db push --force-reset`, or any command against a non-local database (Content Tasks checklist: no network commands).

## Scope
1. `registry/libraries/prisma.md` (and sibling if accepted) with dual Contracts, `sources`, `verifiedAt`.
2. Fixture: Express or Fastify + Prisma; e2e selects the expected id.
3. `src/ui/catalog.ts`: a **Database** library group.
4. PRD §4.2, §8.2, §9; README.
5. `minor` changeset.

## Out of scope
- Prisma Accelerate, Pulse, or other hosted products.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects the expected id; `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add prisma coverage`

## Notes

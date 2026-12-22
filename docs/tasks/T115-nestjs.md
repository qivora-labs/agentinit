# T115 · Content: NestJS

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M23 — Coverage: frameworks | T109 | T121 | §4.2, §8.2, §9 | M |

## Goal
NestJS projects get framework rules for modules, providers, controllers, DTO validation, and testing.

## Context
Backlog P3.2, approved for 0.4 (owner, 2026-12-22; also in PRD §7 v0.4). Express and Fastify fragments exist; Nest runs on top of one of them. The `express` fragment's globs include `**/*.controller.ts`, which also matches Nest controllers.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Range and ids.** Recommended: `nestjs` for the current `@nestjs/core` major at task time and the previous one if directives differ (PRD §9).
2. **Express / Fastify in a Nest project.** Recommended: check whether detection selects `express` or `fastify` in a fresh Nest project (`@nestjs/platform-express` / `-fastify` pull them in). If it does, give `express`, `express-4`, and `fastify` `skipWith: [nestjs]` (T109's field) so Nest projects get only `nestjs`.
3. **TypeScript-only.** Recommended: `<!-- agentinit:typescript-only -->` (Nest depends on TypeScript decorators); a JavaScript Nest project gets the fragment without a JavaScript Contract.
4. **Globs.** Recommended: `{{src}}**/*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.dto.ts`, `*.guard.ts`, `*.interceptor.ts`, `*.pipe.ts`; `scope: auto`; `moduleSystem` left unset (Nest projects are usually CommonJS).

## Scope
1. `registry/frameworks/nestjs.md` with Boundary, Directives, Contract, `sources`, `verifiedAt`, and an optional `## Map` for `ARCHITECTURE.md` (`modules/`, `common/`).
2. Library `compatibleWith`: none of the current React-only libraries apply; `zod`, `prisma`, `drizzle`, `jest` have no `compatibleWith`.
3. Fixture `nestjs-ts`; e2e selects `nestjs` and not `express`.
4. `src/ui/catalog.ts`: **Backend / API**.
5. PRD §4.2, §8.2, §9; README.
6. `minor` changeset.

## Out of scope
- Nest microservices transports and GraphQL modules beyond one directive each.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture selects `nestjs` only; `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add nestjs coverage`

## Notes

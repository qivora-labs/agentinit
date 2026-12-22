# T108 · Content: Zod

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M22 — Coverage: libraries | — | T121 | §4.2, §8.2, §9 | M |

## Goal
Projects that use Zod get rules for schemas and parsing at trust boundaries, whether or not they use React Hook Form.

## Context
Approved for 0.4 (owner, 2026-12-22). Today Zod guidance exists only inside `react-hook-form-zod`, which needs `react-hook-form`, `zod >=4`, and `@hookform/resolvers` together and a React framework. Backend projects (Express, Fastify, Hono, NestJS, tRPC) use Zod without forms. Zod 3 was left out of 0.2 (backlog note).

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Ids and ranges.** Recommended: `zod` for `zod >=4`, and `zod-3` for `zod >=3.22 <4` if Zod 3 is still common on npm at task time (the error-customization and string-format APIs differ between majors).
2. **Overlap with `react-hook-form-zod`.** Recommended: `zod` owns schema design and `safeParse` at boundaries; `react-hook-form-zod` keeps only form wiring (resolver, field errors, sharing the schema with the server). Remove duplicated directives from `react-hook-form-zod` and bump its version.
3. **Scope and globs.** Recommended: `scope: auto` with globs for schema files (`{{src}}**/*.schema.ts`, `{{src}}**/schemas/**/*.ts`, `{{src}}**/validation/**/*.ts`) so the description can also activate it; no `compatibleWith`.

## Scope
1. `registry/libraries/zod.md` (and `zod-3.md` if accepted) with dual Contracts, `sources`, `verifiedAt`.
2. `react-hook-form-zod` trimmed per Decision 2.
3. Fixtures: an Express + Zod 4 fixture (and Zod 3 if accepted); the existing forms fixture selects both `zod` and `react-hook-form-zod` without duplicated rule text (no-duplication test).
4. `src/ui/catalog.ts`: **Forms & Validation**.
5. PRD §4.2, §8.2, §9; README.
6. `minor` changeset (new coverage; changed output for projects with `react-hook-form-zod`).

## Out of scope
- Other validation libraries (Valibot, ArkType).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Fixtures select the expected ids; no directive appears in both Zod fragments.
- [ ] `pnpm registry:check` passes; human review recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm registry:check
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(registry): add zod coverage`

## Notes

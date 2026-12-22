# T121 · 0.4 Fixtures, Acceptance Tests, and Docs

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M24 — 0.4 release gate | T105, T106–T113, T115–T120 | T123 | §8.1, §8.2, §13 | M |

## Goal
The 0.4 features work together end to end, the acceptance list covers them, and the user docs describe the new coverage and the Antigravity target in one place.

## Context
Each task tests its own behavior. This task covers combinations (new frameworks with the new libraries, Antigravity next to other agents), the docs that span several tasks, and `tests/ACCEPTANCE.md` (PRD §8.1). Monorepo combinations belong to T103 in v0.5.

## Scope
1. E2E scenarios:
   - A NestJS API using Prisma and Jest, with Antigravity and Claude Code selected: `doctor` clean; Antigravity rules and skills present; no workflow listed twice by one agent (T105).
   - A Vue (Vite) app using Tailwind CSS v3 and Zod, with Antigravity and Windsurf selected: `doctor` clean; no `.devin/skills/` (T105).
   - A 0.3.0 single-project manifest (unpinned upgrade): `doctor` exits `0` with warnings only for new coverage (`unselected` while versions differ, T71) and new outputs (`missing`, T84); `doctor --strict` exits `2`.
   - Agent defaults: a project with no agent files still gets the four existing agents; one with `.agents/rules/` also gets Antigravity.
2. `tests/ACCEPTANCE.md`: 0.4 criteria linked to their tests.
3. README: coverage table (every new id with its range), the Antigravity row in the agent table and minimums, and a short "What's new in 0.4".
4. `CONTRIBUTING.md`: how to write a component-file Contract (T114) and when to use `skipWith` (T109).
5. PRD §8.2 fixture list and §13 Known Limitations for 0.4 (Antigravity: skills may start on their own; conventions scan skips component files).
6. Dogfood: `node dist/cli.js update` on this repository; record the result under **Notes**.

## Out of scope
- New features or fragments.

## Acceptance criteria
- [ ] E2E scenarios pass on Linux and Windows CI.
- [ ] README, CONTRIBUTING, and PRD §8.2 / §13 reflect 0.4.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm registry:check && pnpm smoke
```

## Commit
`test(e2e): cover 0.4 coverage and antigravity together`

## Notes

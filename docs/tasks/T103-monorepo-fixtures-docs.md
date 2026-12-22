# T103 · Monorepo Fixtures, Acceptance Tests, and Docs

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | T102 | T124, T125 | §8.1, §8.2, §13 | M |

## Goal
Monorepo support is covered end to end on realistic fixtures for each workspace tool, and the docs explain it in one place.

## Context
T96–T102 each test their own part. This task covers the combinations, including monorepos that use the v0.4 frameworks and Antigravity, the acceptance list in `tests/ACCEPTANCE.md` (PRD §8.1), and user docs.

## Scope
1. Fixtures (PRD §8.2): `pnpm-monorepo` (now accepted), `npm-workspaces`, `yarn-workspaces`, `turbo-pnpm`, and a mixed-language monorepo (one JavaScript package, one TypeScript package). Snapshot the full generated tree for `pnpm-monorepo` under `tests/__snapshots__/e2e/`.
2. E2E:
   - `init --yes` → add a workspace package → `doctor` warns `package-added` → `update` → `doctor` clean → `remove --all`.
   - A monorepo with a Vue package, a NestJS API using Prisma, and a shared library tested with Jest; Antigravity and Claude Code selected; `doctor` clean; per-package `CLAUDE.md` present; Antigravity rules and skills written once at the root with prefixed globs.
   - A 0.4.0 single-project manifest (unpinned upgrade): `doctor` exits `0` with warnings only for new outputs (T84); `doctor --strict` exits `2`.
3. `tests/ACCEPTANCE.md`: monorepo criteria linked to their tests.
4. README: a "Monorepos" section (what goes where, `--package`, the VS Code nested `AGENTS.md` setting, Antigravity loading a package's `AGENTS.md` only when that package is the open workspace) replacing the FAQ answer, and a short "What's new in 0.5".
5. `docs/compatibility.md`: nested `AGENTS.md` / `CLAUDE.md` rows per agent (Antigravity: only when the package is the open workspace), with sources and dates.
6. PRD §8.2 fixture list, and PRD §13: replace "Monorepos are detected but not compiled" with the remaining limits.

## Out of scope
- Per-package agent selection or per-package rule folders.

## Acceptance criteria
- [ ] Fixtures and the snapshot are committed; e2e passes on Linux and Windows CI.
- [ ] README, compatibility notes, and PRD §13 describe monorepo output.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm smoke
```

## Commit
`test(e2e): cover monorepo setup across workspace tools`

## Notes

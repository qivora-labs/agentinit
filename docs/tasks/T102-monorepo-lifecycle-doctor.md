# T102 · Lifecycle Commands and `doctor` in a Monorepo

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | T101 | T103 | §6.5, §6.6, §9 | L |

## Goal
`update`, `add`, `remove <id>`, `remove --all`, and `doctor` work at a monorepo root, per package where it matters.

## Context
T77 gave the lifecycle commands one sync pipeline; T101 adds the monorepo path to it. `doctor` (PRD §6.5) is the CI check: its `--json` issue kinds and exit codes are public API (`CONTRIBUTING.md#compatibility`), so a new kind needs a `BREAKING CHANGE` note in the changeset.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§6.5, §6.6).
1. **Choosing a package.** Recommended: `add <id...>` and `remove <id...>` take `--package <path>` (repeatable). Without it, `add` applies to every package where the fragment is compatible and detected-or-forced, and `remove` to every package that selects it; the report lists the packages touched.
2. **New `doctor` kinds.** Recommended: `package-added` (a workspace package not in the manifest and not excluded; **warning**, fix `npx @agentinit/cli update`) and `package-removed` (a manifest package whose folder is gone; **error**, fix `update`, which deletes its owned files). `nested-manifest` from T98 is a **warning**.
3. **Issue paths.** Recommended: per-package issues use the full path from the root (`apps/web/AGENTS.md#core`), so `--format github` annotations point at the right file.

## Scope
1. `src/commands/{update,add,remove}.ts`: monorepo path, `--package`, fuzzy suggestions for unknown package paths.
2. `remove --all` at a root removes every package's owned files and blocks under the existing rules (PRD §6.6).
3. `src/doctor/checks.ts`: run the existing checks per package plus the new kinds; unpinned-CI rule holds (a newer CLI's new output is a warning, T84).
4. Tests: each command on the T97 fixture; `doctor` clean after `init`, `package-added` after adding a workspace package, `package-removed` after deleting one.
5. PRD §6.5, §6.6; README lifecycle section.
6. `minor` changeset with `BREAKING CHANGE: doctor --json issue kinds gained package-added (warning), package-removed (error), and nested-manifest (warning).`

## Out of scope
- New lifecycle commands.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] All lifecycle commands and `doctor` covered by tests at a monorepo root.
- [ ] A `minor` changeset with the `BREAKING CHANGE` note exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(cli): support lifecycle commands and doctor in monorepos`

## Notes

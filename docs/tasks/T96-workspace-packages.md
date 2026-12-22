# T96 · Discover Workspace Packages

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | — | T97 | §3.3, §4.2 | M |

## Goal
At a monorepo root, detection lists the workspace packages (POSIX paths relative to the root) from the workspace config, instead of only reporting that the directory is a root.

## Context
Backlog P3.1. `src/detect/workspace.ts` already finds a root (`isMonorepoRoot`: pnpm, npm/Yarn `workspaces`, Turborepo, Nx, Lerna), and `detectProject` throws the "Run inside a single package" error. Running inside one package works since T55 (versions and package manager come from the lookup root). This task only adds discovery; the root still exits `1` until T101.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§3.3 **Monorepo root**).
1. **Sources per tool.** Recommended: pnpm → `pnpm-workspace.yaml` `packages`; npm / Yarn → `package.json` `workspaces` (array or `{ packages }`); Lerna → `lerna.json` `packages`, falling back to the package-manager list; Turborepo → the package manager's list (Turborepo has no list of its own). Nx → the package-manager list when present; Nx "integrated" repos with only `project.json` files are not supported (notice, exit `1`).
2. **What counts as a package.** Recommended: a matched directory that contains a `package.json`. Skip `node_modules`, the folders in `src/detect/ignored-directories.ts`, and the root itself. Negated globs (`!packages/legacy`) are honoured.
3. **Limits.** Recommended: at most 50 packages; above that, exit `1` with a message to run inside a package (keeps `init` within the PRD §8.1 time budget and the review card readable).

## Scope
1. `src/detect/workspace.ts`: `listWorkspacePackages(root, pkgJson, tool)` returning `{ path, name }[]` sorted with `compareText`, or a typed failure (`no-packages`, `too-many`, `nx-integrated`, `unreadable-config`).
2. Parse `pnpm-workspace.yaml` with `yaml` and `lerna.json` with the existing JSONC reader; expand globs with `tinyglobby` (both already in PRD §4.2).
3. Unit tests: each tool, negated globs, nested globs (`packages/**`), a glob that matches a folder without `package.json`, an empty list, the package limit.
4. Extend `tests/fixtures/pnpm-monorepo` (or add fixtures) with at least two packages, one of them in a nested folder.

## Out of scope
- Detecting each package's stack (T97).
- Changing the root exit code (T101).

## Implementation notes
- Read-only; this module may touch disk (ARCHITECTURE.md `detect/`).
- Return POSIX paths on every OS; tests run on Windows in CI.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Packages are listed for pnpm, npm, Yarn, Lerna, Turborepo, and Nx-with-workspaces fixtures; failures are typed.
- [ ] No changeset (no user-visible change yet).

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(detect): list workspace packages at a monorepo root`

## Notes

# T98 · Monorepo Manifest and Owned Paths

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | T97 | T99, T100 | §6.2, §5.2, §9 | M |

## Goal
One manifest at the monorepo root records each package's selections and every generated file, and agentinit may write the per-package entry files the nested core needs.

## Context
PRD §6.2 manifest rules: changes in 0.x are additive; a new value in a closed field (`mode`, `language`, `agents`) needs a minor release; older readers that fail the schema but see a newer `cliVersion` print the upgrade message (T57). `src/owned-paths.ts` limits the paths agentinit may write or delete.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§6.2, §5.2).
1. **Shape.** Recommended: `mode: "monorepo"` (new closed value, so a 0.4 CLI shows the upgrade message instead of misreading the file) plus `packages: { "<path>": { language, frameworks, libraries, architecture, excluded } }`. Repository-wide choices stay in `selections` (`agents`, `workflows`, `copilotInline`). `fragments` stays one map (one version per fragment id across the repository).
2. **Owned paths per package.** Recommended: `<pkg>/AGENTS.md`, `<pkg>/ARCHITECTURE.md`, and `<pkg>/CLAUDE.md` (managed blocks only), where `<pkg>` is a path recorded in `packages`. File keys use the same `#blockId` form (`apps/web/AGENTS.md#core`).
3. **A package that also has its own manifest** (initialized from inside before 0.5). Recommended: root `init` reports it and leaves the package manifest alone; `doctor` at the root warns (`nested-manifest`, warning). The user removes it with `remove --all` inside the package.

## Scope
1. `src/io/manifest.ts`: schema, read, and write for the monorepo shape; round-trip tests; unknown keys still preserved.
2. Check the read order: a 0.4 CLI must reach the upgrade message (not the "monorepo root" error) for a 0.5 monorepo manifest. If `doctor` / `init` in 0.4 detect before reading the manifest, record that in **Notes** and in the release notes for T125.
3. `src/owned-paths.ts`: accept the per-package paths only for packages listed in the manifest being written or read.
4. Tests: owned-path validation rejects `<pkg>/` paths that are not recorded packages and anything outside the four entry files.

## Out of scope
- Planning or writing the files (T99, T100).
- `doctor` checks for the new shape (T102).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Single-project manifests are unchanged byte for byte.
- [ ] No changeset yet (T101 adds it with the feature).

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(io): record workspace packages in the manifest`

## Notes

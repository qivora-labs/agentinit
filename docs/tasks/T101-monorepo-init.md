# T101 · `init` at a Monorepo Root

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | T99, T100 | T102 | §3.1, §3.3, §3.5, §8.1 | L |

## Goal
`npx @agentinit/cli` at a monorepo root detects every package, shows one review, and writes the nested core and root rules, instead of exiting `1`.

## Context
Today a root exits `1` with *"This directory is a monorepo root (…). Run inside a single package."* (PRD §3.3, §3.5, §8.1). T97–T100 provide detection, the manifest, and the plan. Running inside a single package keeps working.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§3.3, §3.5).
1. **Summary.** Recommended: one card with a row per package (path, framework, libraries count, language) and the repository-wide rows (package manager, agents). *Customize* first asks which packages to include (multi-select, all preselected), then offers per-package stack changes for the packages the user picks.
2. **`--yes`.** Recommended: include every discovered package with detected defaults; packages with no framework get base rules. The §3.5 row "Monorepo root → exit `1`" becomes "include all packages".
3. **Running inside a package of an initialized monorepo.** Recommended: exit `1` with *"This package is managed from the monorepo root (<path>). Run agentinit there."* unless the package has its own manifest (then the single-project path continues, and T98's `nested-manifest` warning applies at the root).
4. **Opt-out of a package.** Recommended: an excluded package is recorded in the manifest (`excludedPackages`) so re-runs and `doctor` don't suggest it again.

## Scope
1. `src/commands/init.ts` and `src/commands/sync.ts`: monorepo path for interactive, `--yes`, `--dry-run`, and `--json` (`--json` gains a `packages` array; additive).
2. `src/ui/`: card rows per package, package multi-select, per-package customize; error copy for Decision 3.
3. Re-run behavior (PRD §3.4): added / removed frameworks and libraries listed per package; a newly added workspace package is listed as new.
4. E2E on the T97 fixture: `init --yes`, re-run is "Already up to date", `--dry-run` writes nothing.
5. PRD §3.3, §3.5, §8.1 (replace the "monorepo root exits `1`" criterion); README FAQ.
6. `minor` changeset. `--json` adds fields only; note it in the changeset.

## Out of scope
- `update`, `add`, `remove`, and `doctor` (T102).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] `init --yes` at the fixture root exits `0` and writes the expected tree (snapshot).
- [ ] Running inside a managed package exits `1` with the message from Decision 3.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(init): set up every workspace package from the monorepo root`

## Notes

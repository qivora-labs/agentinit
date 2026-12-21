# T79 · `add <id...>` Command

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M14 — Lifecycle commands | T77 | T91 | §3.1, §6.6 | M |

## Goal
`npx @agentinit/cli add zustand tanstack-query` adds fragments to the saved selection and regenerates only what changes, without the interactive Customize flow.

## Context
PRD §6.6 (v0.3): `add <id...>` updates selections in the manifest and regenerates affected files; unknown ids get fuzzy suggestions. Selections today: `frameworks`, `libraries`, `architecture`, `language`, `excluded`, `workflows` (`src/io/manifest.ts`). An id in `excluded` (T43) is one the team left out on purpose; adding it must take it out of `excluded`.

**Owner decision (2026-11-30):** adding a fragment whose package version is outside its `appliesTo` range exits `1` and shows the supported range, unless `--force` is passed. With `--force` it is written, and `doctor` then reports `unsupported-version` for it until the package is upgraded.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §6.6.
1. **Single-valued categories.** Recommended: `add` rejects language and architecture ids with a hint to run `init` (Change setup), because they replace a value rather than add one. Alternative: `add feature-based` switches the architecture.
2. **Workflow ids.** Recommended: reject with a hint. Workflows are all-or-nothing (`selections.workflows`); `init` without `--no-workflows` turns them back on.
3. **Package not installed.** A library fragment whose package isn't in `package.json` (for example `add zustand` before installing it). Recommended: exit `1` *"zustand is not installed"*; `--force` adds it anyway. This matches the range rule above.
4. **`requires`.** Recommended: when an added fragment `requires` another id that isn't selected, add both and say so in the report.

## Scope
1. Register `add <...ids>` in `src/main.ts`; `src/commands/add.ts`.
2. Validate every id with `matchFragmentIds` (T77) before writing anything. An unknown id exits `1`: *Unknown fragment "zustnd". Did you mean "zustand"?* Ids that are already selected are reported as "already selected" and are not an error.
3. Apply the range and installed-package rules (decision above and Decisions 3). `--force` skips them; the report still warns.
4. Use `conflicts` from the resolver: adding a fragment that conflicts with a selected one exits `1` and names both.
5. Transform: add to `frameworks` / `libraries` by category, remove from `excluded`, then run the T77 core.
6. `--dry-run`, `--json`, `--yes` behave as in `init`; TTY report lists added fragments and the files written.
7. README command list, `--help`, PRD §3.1 and §6.6.
8. Tests: e2e tests for adding a detected-but-excluded library, an unknown id (with a suggestion), out of range with and without `--force`, a conflict, an already-selected id, `--dry-run --json`; a `doctor` run after `add --force` reports `unsupported-version`.
9. `minor` changeset.

## Out of scope
- `remove <id>` (T80). Team fragment ids work once T82 lands; T91 tests the combination.

## Implementation notes
- Range checks reuse the resolver's `appliesTo` logic; don't write a second semver check.
- All validation happens before the first write, so a failure leaves the project unchanged.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] `add <id>` updates `selections` and `excluded` and writes only the files that change.
- [x] Out-of-range `add` exits `1` without `--force` and succeeds with it.
- [x] Unknown ids get suggestions; nothing is written when any id is invalid.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(add): add fragments to an initialized project`

## Notes
- Owner (2026-12-02): all four recommended decisions — reject language/architecture (hint Change setup); reject workflows (hint); missing package → exit `1` / `--force` adds; `requires` auto-adds both and reports. Recorded in PRD §6.6.
- Range / missing-package checks use exported `fragmentAppliesToNotices` and `missingDetectPackages` from `src/registry/resolve.ts`.
- `setupFromSaved` unions saved frameworks/libraries with detection (minus excluded) so `add --force` keeps out-of-range or missing-package ids. Sticky selections on non-interactive re-sync are recorded in PRD §3.4 / §6.6; interactive Added / Removed still uses detection-only drafts.
- Conflict coverage lives in `tests/commands/add.test.ts` (stub registry); the bundled registry has no `conflictsWith` pairs for an e2e pair (intentional; unit test is the proof).

# T82 · Team Fragments in `init`, `doctor`, and `list`

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M15 — Team fragments and customization | T81 | T91 | §3.1, §6.2, §6.5, §7 | M |

## Goal
Every command that loads the registry also loads the project's team fragments, so team rules compile to every target, show up in `list`, and are checked by `doctor`.

## Context
T81 provides the loader and merge. Commands call `loadRegistry()` today without the project root. This task passes the root, reports team-fragment problems, and makes the source visible.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Selection.** A team rule fragment with `detect` rules is selected like a bundled one. Recommended: a team fragment **without** `detect` rules is selected automatically (the team put it there on purpose); `remove <id>` / Customize can still exclude it.
2. **Manifest.** Recommended: no new field. `fragments` records the team fragment's version as for bundled ones. Whether an id came from the team folder is derived again on each run.
3. **`doctor` kind.** Recommended: new error kind `team-fragment-invalid` (one issue per file) under the `manifest` check group. Other checks still run, using only the valid team fragments.

## Scope
1. `init`, `update`, `add`, `remove`, `doctor`, and `list` load the merged registry for the project root (after `--cwd`).
2. `list` shows a `source` column (`team` / `bundled`, and `replaces bundled` when shadowing). `list --json` adds `source` to each entry (additive).
3. The review card and TTY report mention the number of team fragments when there are any.
4. `doctor`: `team-fragment-invalid` (error); `--json` documents the new kind; TTY grouping and the `never` switches updated.
5. Editing a team fragment changes generated output. With matching CLI versions that is `outdated` (error); the fix is to re-run `init` or `update`. Confirm this with a test; no new kind is needed.
6. README section "Team fragments"; CONTRIBUTING notes that the registry schema applies to team fragments; PRD §6.5 kinds table.
7. Tests: e2e tests for a team rule compiled to all four targets, a team fragment replacing a bundled one (`list` shows it), an invalid team fragment (`init` exits `1`; `doctor` reports `team-fragment-invalid`), an edited team fragment → `outdated`, and `add` / `remove` of a team id.
8. `minor` changeset (new behavior, `--json` field and kind).

## Out of scope
- `/agentinit-customize` (T85).

## Implementation notes
- Keep greenfield mode working: an empty folder has no `.agentinit/fragments/`.
- `scripts/check-registry.ts` keeps checking the bundled registry only.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] Team fragments compile to every target and replace bundled ones by id.
- [x] `list` and `list --json` show the source.
- [x] `doctor` reports invalid team fragments and edited team fragments.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat: compile team fragments from .agentinit/fragments`

## Notes
Owner confirmed recommended decisions (2026-12-07):
1. **Selection:** team framework/library fragments without `detect` are auto-selected; with `detect`, same as bundled. `remove <id>` / Customize can exclude.
2. **Manifest:** no new field; versions in `fragments` as for bundled; source re-derived each run.
3. **`doctor` kind:** `team-fragment-invalid` (error, one per file) under the manifest check group; other checks still run on valid team fragments.

`remove --all` does not fail on invalid team fragments so teardown still works when `.agentinit/fragments/` holds broken or non-fragment files.

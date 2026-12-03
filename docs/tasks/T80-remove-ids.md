# T80 · `remove <id...>`

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M14 — Lifecycle commands | T77 | T91 | §3.1, §6.6 | M |

## Goal
`npx @agentinit/cli remove zustand` takes one fragment out of the setup, deletes its generated files, and keeps it out, while `remove --all` keeps working as it does today.

## Context
`remove [ids...]` is already registered in `src/main.ts`, but `src/commands/remove.ts` rejects ids with `ONLY_ALL`. PRD §6.6 (v0.3) plans `remove <id...>`. A removed fragment that is still detected would come back on the next `init --yes` and show up in `doctor` as `unselected`, so removing it also has to record the opt-out.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §6.6.
1. **Opt-out.** Recommended: `remove <id>` drops the id from `frameworks` / `libraries` **and** adds it to `excluded`, so `init` and `doctor` respect it. `add <id>` (T79) reverses both.
2. **Edited outputs.** Recommended: the same rules as `remove --all` (§6.6): interactive asks *Keep* (default) or *Delete after backup*; `--yes` keeps and reports; `--force` backs up and deletes.
3. **Dependents.** Removing an id that another selected fragment `requires`. Recommended: exit `1` naming the dependents, unless they are removed in the same command.
4. **Language, architecture, workflow ids.** Recommended: reject with a hint, as in T79.

## Scope
1. `remove` with ids and without `--all` runs the T77 core with a transform that removes the ids and adds them to `excluded`. `remove --all` with ids still exits `1`.
2. Validate ids with `matchFragmentIds` (T77); unknown ids exit `1` with a suggestion; ids that aren't selected are reported, not an error.
3. Deleted outputs go through the existing stale-file path (files the manifest owns that the new plan no longer contains).
4. `--dry-run`, `--json`, `--yes`, `--force` supported.
5. Update the `ONLY_ALL` message and `--help`; README; PRD §6.6 (remove the "`remove` with fragment ids is not available yet" sentence).
6. Tests: e2e tests for removing a library (files gone, `excluded` updated, `doctor` clean), an unknown id, a non-selected id, an edited rule file with `--yes` and with `--force`, a dependent, `--dry-run --json`, and `add` after `remove` restoring the files.
7. `minor` changeset.

## Out of scope
- `remove --all` behavior (unchanged).

## Implementation notes
- Reuse `computeChanges` / `applyChanges` through the core; don't add a second deletion path next to `applyRemoveAll`.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] `remove <id>` deletes that fragment's outputs in every target and records the opt-out.
- [x] `doctor` reports no `unselected` issue for a removed, still-detected fragment.
- [x] `remove --all` tests pass unchanged.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(remove): remove individual fragments by id`

## Notes
- Owner (2026-12-03): all four recommended decisions — opt-out via drop from frameworks/libraries **and** add to `excluded`; edited outputs follow keep / `--force` backup-delete (sync core never prompts; interactive Keep/Delete remains on `remove --all`); dependents exit `1` unless removed together; reject language/architecture/workflow ids with hints. Recorded in PRD §6.6.
- cac command form is `remove [...ids]` (and `add <...ids>`) so multiple ids bind as a true variadic; `[ids...]` only kept the first and failed `checkUnusedArgs`.

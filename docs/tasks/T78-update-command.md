# T78 · `update` Command

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M14 — Lifecycle commands | T77 | T89, T91 | §3.1, §6.6 | M |

## Goal
`npx @agentinit/cli update` re-syncs an initialized project without prompting and lists which fragment versions changed since the last run.

## Context
PRD §6.6 (v0.3): *"`update`: non-interactive re-sync (equivalent to `init --yes` with a manifest) that also lists fragment version changes since the last run."* Today users get this with `init --yes`, but that command doesn't say what changed in the rules, and it starts the greenfield wizard when there is no manifest.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §6.6.
1. **No manifest.** Recommended: exit `1` with *"Not initialized."* and the `init` hint, the same as `remove`. Alternative: fall through to `init --yes`.
2. **TTY prompts.** Recommended: `update` never prompts, even on a TTY: edited files are skipped and reported, as with `--yes`. `--force` keeps its backup-and-replace meaning.
3. **Fragment change list.** Recommended: one line per change, `zustand 1.0.0 → 1.1.0`, plus `added` / `removed` for ids that enter or leave the resolved set. In `--json`, a `fragmentChanges` array of `{ id, from, to }` (`from` or `to` is `null` for added / removed).

## Scope
1. Register `update` in `src/main.ts`; `src/commands/update.ts` calls the T77 core with the identity transform.
2. Pure helper `fragmentChanges(previous: Record<string, string>, next: Record<string, string>)` (manifest `fragments` before and after), sorted by id with `compareText`. Put it where `doctor` can reuse it (T89), for example `src/registry/` or `src/plan/`.
3. TTY report: the usual grouped `init` report, then a "Rule updates" list (omitted when empty). "Already up to date" when nothing changed.
4. `--dry-run` and `--json` supported; `--json` adds `fragmentChanges`.
5. `--help` text, README command list, PRD §3.1 and §6.6.
6. Tests: unit tests for `fragmentChanges`; e2e tests for an up-to-date project, a manifest with an older fragment version, no manifest, an edited file (skipped and reported), and `--dry-run --json`.
7. `minor` changeset.

## Out of scope
- `add` / `remove <id>` (T79, T80).
- The doctor `fragment-update` check (T89).

## Implementation notes
- Fragment versions come from the manifest `fragments` map that `init` already writes (`fragmentVersions` in `init.ts`).
- Exit codes follow `init`: `0` on success (including skipped edited files), `1` on errors.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] `update` on an up-to-date project prints "Already up to date" and writes nothing.
- [x] A fragment version bump is listed in TTY and `--json` output.
- [x] `update` never prompts.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(update): add non-interactive update command`

## Notes
- Owner (2026-12-01): all three recommended decisions — no manifest → exit `1` "Not initialized." + init hint; never prompt (edited skipped; `--force` backs up); fragment list as `id from → to` / `added` / `removed`, `--json` `fragmentChanges: { id, from, to }` with nulls. Recorded in PRD §6.6.
- `fragmentChanges` lives in `src/registry/fragment-changes.ts` for T89 reuse.
- When files are unchanged but fragment versions differ, `update` still rewrites the manifest `fragments` map (and `cliVersion`) so the next run does not re-list the same bumps; `--dry-run` skips that write.
- Sync report helpers accept optional `fragmentChanges` so `init` `--json` stays unchanged.

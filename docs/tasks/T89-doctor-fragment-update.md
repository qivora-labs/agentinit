# T89 · `doctor` Reports Newer Fragment Versions

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M17 — `doctor` for CI | T78 | T91 | §6.5 | S |

## Goal
`doctor` names the fragments whose versions changed since the manifest was written, so a team can see which rules an `update` would bring in.

## Context
Backlog P2.5. Today `rules-update` (warning, T49) says *that* a file's generated text differs under a newer CLI, but not *which* fragment changed or to what version. T78 adds a pure `fragmentChanges(previous, next)` helper; this task reuses it.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §6.5.
1. **Kind and severity.** Recommended: a new kind `fragment-update`, always a **warning**, one issue per changed fragment (`zustand 1.0.0 → 1.1.0`), with the fix `npx @agentinit/cli update`. `--strict` (T88) makes it fail like any warning.
2. **Overlap with `rules-update`.** Recommended: keep both. `rules-update` is about files; `fragment-update` is about rule versions. A team fragment whose version changed but whose files were regenerated reports nothing.

## Scope
1. A pure check in `doctor/checks.ts`: compare the manifest `fragments` with the resolved fragment versions; report changed versions only (added and removed ids are already covered by `unselected` / `stale`).
2. New kind in `--json`, TTY grouping, and the `never` switches; PRD §6.5 table.
3. Tests: same versions (no issue); a bumped version (warning, exit `0`); `--strict` (exit `2`).
4. `minor` changeset (new `--json` kind).

## Out of scope
- Changing `rules-update`.

## Implementation notes
- `doctor/checks.ts` stays pure; versions come from the resolved selection the command already builds.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] A bumped fragment version is reported as a warning with an `update` fix.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(doctor): report newer fragment versions`

## Notes
- Owner (2026-12-12): both recommended decisions — kind `fragment-update` always warning, one issue per changed id, fix `npx @agentinit/cli update`, `--strict` fails it; keep `rules-update` (files) and `fragment-update` (versions) both. Recorded in PRD §6.5.

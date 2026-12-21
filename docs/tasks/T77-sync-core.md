# T77 · Shared Sync Core and Fragment Id Matching

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M14 — Lifecycle commands | — | T78, T79, T80 | §3.4, §6.6 | M |

## Goal
One non-interactive "sync from saved selections" pipeline that `init --yes` (with a manifest), `update`, `add`, and `remove <id>` all call, plus a pure helper that matches user-typed fragment ids against the registry with suggestions.

## Context
`src/commands/init.ts` (about 1,170 lines) already re-syncs from a manifest: `setupFromManifest`, `resolveExcluded`, `profileFor`, `manifestBody`, `prepareWrite`, and `applyPreparedWrite`. The three new commands need the same path with different selections: `update` keeps them, `add` adds ids, and `remove` drops ids and excludes them. Copying that path three times would split the safety rules (CLI-version guard §3.4, conflict defaults §6.3, `--dry-run`, `--json`). This task is a refactor; the only intentional behavior tweak is greenfield+manifest+`--yes` re-sync (PRD §3.5).

## Scope
1. Extract a `syncFromManifest` function (name is the implementer's choice) into `src/commands/` (for example `src/commands/sync.ts`). Its inputs are `RunContext`, the logger, the loaded registry, the read manifest, and a `selections` transform `(saved) => next`. It detects the project, builds the profile from the transformed selections, plans, computes changes, applies them under the `--yes` / `--force` / `--dry-run` rules, writes the manifest, and returns the apply report plus the plan.
2. `init` with a manifest and `--yes` calls it with the identity transform. Interactive `init` keeps its own flow (summary, review card); it may reuse pieces of the core.
3. Pure helper `matchFragmentIds(registry, ids)` in `src/registry/` (or `src/suggest.ts`) returns, for each input id, either the fragment (with its category) or `unknown` with the closest id from `closestMatch` (`src/suggest.ts`). Duplicates in the input are reported once.
4. The CLI-version guard (§3.4: an older major/minor exits `1` unless `--force`; a newer unreadable manifest exits `1`) is part of the core, so every caller gets it.
5. Tests: the existing `init` e2e and screen snapshots pass unchanged; unit tests for `matchFragmentIds` (exact, unknown with suggestion, unknown without a close match, duplicate input).

## Out of scope
- The `update`, `add`, and `remove <id>` commands (T78–T80).
- Any change to interactive `init` screens.

## Implementation notes
- `commands/` may import anything; keep `registry/resolve.ts` and `plan/` pure.
- Keep `--json` payload building in one place so the three new commands can reuse `reportPayload`.
- If a piece of `init.ts` is hard to extract cleanly, leave it and note it under **Notes** rather than changing behavior.

## Acceptance criteria
- [x] `init --yes` on an initialized project goes through the shared core.
- [x] All existing tests and snapshots pass without changes to expected output.
- [x] `matchFragmentIds` is covered by unit tests.
- [x] No changeset (refactor; greenfield+manifest+`--yes` re-sync is a §3.4/§3.5 clarification, not a marketed change).

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`refactor(init): extract shared sync core for lifecycle commands`

## Notes
- Shared core lives in `src/commands/sync.ts` (`syncFromManifest`, `emitSyncReport`, `reportPayload`). Interactive `init` still owns the wizard / review card and imports helpers from sync.
- `matchFragmentIds` is in `src/registry/match-ids.ts`.
- Lifecycle sync applies with `yes: true` (never prompts on conflicts); `--force` still backs up. `prepareWrite` still uses `ctx.isInteractive` for fragment-conflict prompts on `init --yes` on a TTY (unchanged). T78 may want an interactive override when `update` must never prompt.
- Greenfield + manifest + `--yes` re-syncs from saved selections via the core (PRD §3.5). First-time greenfield without a manifest still exits `1`.
- `setupFromSaved` marks selection origins as `detected` (via `selectionOrigins`) so `conflictsWith` stays silent on re-sync, matching `nonInteractiveSelection`.

# T125 · 0.5 Release Gate

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M25 — 0.5 release gate | T103, T124 | Publish `0.5.0` | §7, §8.3, §9 | M |

## Goal
`release/0.5` is ready to merge to `main` and publish `@agentinit/cli@0.5.0`: compatibility re-verified, checklist updated, eval signed, and changesets coherent.

## Context
Final gate for the minor; mirrors T123 for 0.4. `release/0.5` is cut from `main` after `0.4.0` is published. Work lands there first; the last steps merge to `main` and follow the Version Packages flow.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the release checklist.
1. **Prerelease.** Recommended: publish `0.5.0-next.0` (changesets prerelease mode, npm dist-tag `next`) from `release/0.5` before the final release, and ask monorepo users to try it for about a week. Monorepo layouts vary more than the fixtures do, and `latest` stays on 0.4 until the final release. Skip it if no users are reachable to try it.

## Scope
1. **Status:** every M20 and M25 task (T96–T103, T124) is `done` in `docs/tasks/README.md`.
2. **Eval:** T124 is go; link `docs/evals/results-v0.5.md` from the release checklist.
3. **Compatibility:** re-verify every minimum in `docs/compatibility.md`, including the nested-file rows from T103 and the glob-base results from T100.
4. **Release checklist:** add a **0.5.0** section to `docs/release-checklist.md` (all tasks done, eval go, compatibility re-verified, merge `main` into `release/0.5`, the prerelease steps if chosen, PR `release/0.5` → `main`, Version Packages → `0.5.0`, provenance, smoke `npx @agentinit/cli@0.5.0 --version`).
5. **Changesets:** `pnpm changeset status` proposes `0.5.0` with notes covering monorepo support and each `BREAKING CHANGE` (`--json` kinds `package-added`, `package-removed`, `nested-manifest`; manifest `mode: "monorepo"` needs a 0.5 CLI to read). Include T98's read-order finding if a 0.4 CLI shows the "monorepo root" error instead of the upgrade message.
6. **Dogfood:** `doctor` clean on `release/0.5`.
7. **Merge sequence** (owner-operated, documented in the checklist).
8. PRD §7: mark v0.5 items done; move T96–T103, T124, and T125 into [`completed.md`](completed.md) when the next release is planned.

## Out of scope
- Implementing missing features from earlier tasks.
- Creating `release/0.5` (owner operation in backlog).

## Acceptance criteria
- [ ] Decisions recorded under **Notes**.
- [ ] T96–T103 and T124 marked `done`.
- [ ] T124 go recorded; compatibility dates updated.
- [ ] `docs/release-checklist.md` has a 0.5 path an owner can follow.
- [ ] `pnpm changeset status` on the release branch proposes `0.5.0` with accurate notes.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm registry:check && pnpm check:package && pnpm smoke
pnpm changeset status
node dist/cli.js doctor
```

## Commit
`docs: add 0.5 release gate`

## Notes

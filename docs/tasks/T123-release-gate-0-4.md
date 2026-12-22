# T123 · 0.4 Release Gate

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M24 — 0.4 release gate | T121, T122 | Publish `0.4.0` | §7, §8.3, §9 | M |

## Goal
`release/0.4` is ready to merge to `main` and publish `@agentinit/cli@0.4.0`: compatibility re-verified, checklist updated, eval signed, and changesets coherent.

## Context
Final gate for the minor; mirrors T93 for 0.3. Work lands on `release/0.4` first; the last steps merge to `main` and follow the Version Packages flow.

## Scope
1. **Status:** every M20–M24 task (T96–T122) is `done` in `docs/tasks/README.md`.
2. **Eval:** T122 is go; link `docs/evals/results-v0.4.md` from the release checklist.
3. **Compatibility:** re-verify every minimum in `docs/compatibility.md`, including the new Antigravity section and the nested-file rows from T103. `cursor.com/docs` redirected to `docs.grok.com/build` on 2026-12-21: confirm which URL is Cursor's official documentation and update every Cursor source link.
4. **Release checklist:** add a **0.4.0** section to `docs/release-checklist.md` (all tasks done, eval go, compatibility re-verified, merge `main` into `release/0.4`, PR `release/0.4` → `main`, Version Packages → `0.4.0`, provenance, smoke `npx @agentinit/cli@0.4.0 --version`).
5. **Changesets:** `pnpm changeset status` proposes `0.4.0` with notes covering monorepo support, every new fragment id, the Antigravity target, the `skipWith` and `moduleSystem` frontmatter fields, and each `BREAKING CHANGE` (`--json` kinds `package-added`, `package-removed`, `nested-manifest`; manifest `mode: "monorepo"` and agent `antigravity` need a 0.4 CLI to read).
6. **Dogfood:** `doctor` clean on `release/0.4`.
7. **Merge sequence** (owner-operated, documented in the checklist).
8. PRD §7: mark v0.4 items done; move T96–T123 into [`completed.md`](completed.md) when the next release is planned.

## Out of scope
- Implementing missing features from earlier tasks.
- Creating `release/0.4` (owner operation in backlog).

## Acceptance criteria
- [ ] T96–T122 marked `done`.
- [ ] T122 go recorded; compatibility dates updated.
- [ ] `docs/release-checklist.md` has a 0.4 path an owner can follow.
- [ ] `pnpm changeset status` on the release branch proposes `0.4.0` with accurate notes.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm registry:check && pnpm check:package && pnpm smoke
pnpm changeset status
node dist/cli.js doctor
```

## Commit
`docs: add 0.4 release gate`

## Notes

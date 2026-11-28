# T76 · 0.2 Release Gate and Docs

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M13 — 0.2 release gate | T70, T72, T73, T74, T75 | Publish `0.2.0` | §7, §8.3, §9 | M |

## Goal
`release/0.2` is ready to merge to `main` and publish `@agentinit/cli@0.2.0`: compatibility re-verified, checklist updated, eval signed, and changesets coherent.

## Context
Final gate for the minor. Mirrors T48's role for 0.1.0, scoped to 0.2. Work lands on `release/0.2` first; this task's last steps merge to `main` and follow the Version Packages flow.

## Scope
1. **Status**: every M11–M13 task (T59–T75) is `done` in `docs/tasks/README.md`.
2. **Eval**: T75 is go; link `docs/evals/results-v0.2.md` from the release checklist.
3. **Compatibility**: re-verify every minimum in `docs/compatibility.md` against vendor docs; update **Last verified** dates.
4. **Release checklist**: add a **0.2.0** section to `docs/release-checklist.md` (or a sibling) covering: all 0.2 tasks done, JS eval go, compatibility re-verify, merge `main` into `release/0.2`, open PR `release/0.2` → `main`, Version Packages → `0.2.0`, provenance, smoke `npx @agentinit/cli@0.2.0 --version`.
5. **Changelog / changesets**: on `release/0.2`, confirm `pnpm changeset status` proposes `0.2.0` with user-facing notes covering JavaScript support, older majors, doctor language / unselected behavior, and BREAKING CHANGE for JS exit code.
6. **Dogfood**: re-run `init` on this repository if needed; `doctor` clean on `release/0.2`.
7. **Merge sequence** (owner-operated, documented in the checklist):
   - Merge latest `main` into `release/0.2`.
   - Open PR to `main`; CI green.
   - Merge; let Release workflow open/update Version Packages; publish.
8. PRD §7: mark v0.2 items done or point at shipped behavior.

## Out of scope
- Implementing missing features from earlier tasks.
- Zod 3 / Jest / Tailwind v3.
- Creating `release/0.2` (owner operation in backlog; must exist before task PRs).

## Implementation notes
- This planning PR merges to `main` before `release/0.2` is cut; T76 assumes that branch exists.
- Do not publish from a private repo without provenance (same rules as 0.1.0 checklist).
- Prefer one final docs PR on `release/0.2` rather than mixing with feature work.

## Acceptance criteria
- [x] T59–T75 marked `done`.
- [x] T75 go recorded; compatibility dates updated.
- [x] `docs/release-checklist.md` has a 0.2 path an owner can follow.
- [x] `pnpm changeset status` on the release branch proposes `0.2.0` with accurate notes.
- [x] Checklist items for merge/publish are ready for the owner (may remain unchecked until publish day).

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm registry:check && pnpm check:package && pnpm smoke
pnpm changeset status
node dist/cli.js doctor
```

## Commit
`docs: add 0.2 release gate and refresh compatibility`

## Notes
- **Compatibility re-verify (2026-11-28):** Cursor 2.4 (rules 0.45, skills 2.4, AGENTS.md unpinned), Claude Code 2.1.84 (`paths:` list; AGENTS.md direct read 2.1.277; imports 0.2.107), Windsurf 1.12.25 (rules/workflows 1.8.2; workflows still deprecated toward skills in 3.6.22), Copilot/VS Code 1.104 (instructions on-demand 1.102; applyTo/prompts 1.100). Codex, Amp, and opencode still load root `AGENTS.md` per their docs.
- **Changesets:** `pnpm changeset status --verbose` → `@agentinit/cli -> 0.2.0` from twelve pending files; JS exit-`0` BREAKING CHANGE, older majors, doctor language / `unselected`, and related `--json` kinds are covered. Left as-is (no consolidation).
- **Dogfood:** `node dist/cli.js doctor` → "No issues found." (exit 0); init not re-run.
- **Owner next:** merge `main` → `release/0.2`, PR `release/0.2` → `main`, Version Packages → publish. Record merge PR URL and npm `0.2.0` here when published.

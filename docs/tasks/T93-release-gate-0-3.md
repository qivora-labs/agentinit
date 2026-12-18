# T93 · 0.3 Release Gate

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M19 — 0.3 release gate | T91, T92, T94, T95 | Publish `0.3.0` | §7, §8.3, §9 | M |

## Goal
`release/0.3` is ready to merge to `main` and publish `@agentinit/cli@0.3.0`: compatibility re-verified, checklist updated, eval signed, and changesets coherent.

## Context
Final gate for the minor; mirrors T76 for 0.2. Work lands on `release/0.3` first; the last steps merge to `main` and follow the Version Packages flow.

## Scope
1. **Status:** every M14–M19 task (T77–T92, T94, T95) is `done` in `docs/tasks/README.md`.
2. **Eval:** T92 is go; link `docs/evals/results-v0.3.md` from the release checklist.
3. **Compatibility:** re-verify every minimum in `docs/compatibility.md` against vendor docs (including slash-command support for Windsurf and Copilot skills from T94 and T95, and Copilot inline surfaces); update **Last verified** dates.
4. **Release checklist:** add a **0.3.0** section to `docs/release-checklist.md` covering: all 0.3 tasks done, eval go, compatibility re-verified, merge `main` into `release/0.3`, PR `release/0.3` → `main`, Version Packages → `0.3.0`, provenance, smoke `npx @agentinit/cli@0.3.0 --version`.
5. **Changesets:** `pnpm changeset status` proposes `0.3.0` with user-facing notes covering lifecycle commands, team fragments, customize, conventions, doctor CI output, Copilot inline, Windsurf and Copilot workflow skills, and the new `--json` kinds (`team-fragment-invalid`, `fragment-update`).
6. **Dogfood:** `doctor` clean on `release/0.3`.
7. **Merge sequence** (owner-operated, documented in the checklist).
8. PRD §7: mark v0.3 items done; move T77–T95 into [`completed.md`](completed.md) when the next release is planned.

## Out of scope
- Implementing missing features from earlier tasks.
- Creating `release/0.3` (owner operation in backlog).

## Acceptance criteria
- [x] T77–T92, T94, and T95 marked `done`.
- [x] T92 go recorded; compatibility dates updated.
- [x] `docs/release-checklist.md` has a 0.3 path an owner can follow.
- [x] `pnpm changeset status` on the release branch proposes `0.3.0` with accurate notes.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm registry:check && pnpm check:package && pnpm smoke
pnpm changeset status
node dist/cli.js doctor
```

## Commit
`docs: add 0.3 release gate and refresh compatibility`

## Notes
- **No-go lifted:** T94 and T95 are `done`; Windsurf and Copilot workflows ship as skills.
- **Eval:** T92 is go. Owner signed `docs/evals/results-v0.3.md` on 2026-12-16.
- **Compatibility re-verify (2026-12-18):** Cursor still loads `.cursor/skills/` (and `.claude/skills/` for compatibility) as `/` skills; Claude Code skills docs were briefly unreachable (HTTP 502) during this gate, so Claude skill floors stay on the prior verify plus the VS Code / Devin import tables. Devin Local / CLI load `.devin/skills/` with `triggers: [user]`; Cascade workflows remain unsupported. Copilot VS Code skills are GA in 1.109 under `.github/skills/` with slash invoke and `disable-model-invocation`; prompt files remain Local-harness-only (removal February 2027). Copilot AGENTS.md vs `copilot-instructions.md` surface matrix still matches GitHub's custom-instructions reference. Facts recorded in `docs/compatibility.md`.
- **Changesets:** `pnpm changeset status --verbose` → `@agentinit/cli -> 0.3.0` from thirteen pending files; lifecycle, team fragments, customize, conventions, doctor CI / `fragment-update`, Copilot inline, Windsurf and Copilot skills, and `--json` kinds `team-fragment-invalid` / `fragment-update` are covered. Left as-is (no consolidation).
- **Dogfood:** `node dist/cli.js doctor` → "No issues found." (exit 0); init not re-run.
- **Owner next:** merge `main` → `release/0.3`, PR `release/0.3` → `main`, Version Packages → publish. Move T77–T95 into `completed.md` when the next release is planned. Record merge PR URL and npm `0.3.0` here when published.
- **Unblocks:** [T94](T94-windsurf-workflow-skills.md) and [T95](T95-copilot-workflow-skills.md) write skills for those two targets and keep the old paths owned so re-runs clean them up.

# T90 · Copilot Inline Mode

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M18 — Copilot inline mode | — | T91 | §5.1, §5.4, §6.2, §7, §13 | M |

## Goal
An opt-in mode that copies the always-on core into `.github/copilot-instructions.md`, so Copilot surfaces that don't read `AGENTS.md` still get the core rules.

## Context
PRD §13: Copilot surfaces that ignore `AGENTS.md` (for example some JetBrains features) only see the pointer in `copilot-instructions.md`. PRD §7 v0.3 plans an opt-in inline mode, exempt from the no-duplication rule (§5.1, `tests/e2e/no-duplication.test.ts`). `src/targets/copilot.ts` writes the pointer today.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§5.1, §5.4, §6.2).
1. **How to opt in.** Recommended: `init --copilot-inline` saves `selections.copilotInline: true` (additive manifest field; older manifests default to `false`), and `--no-copilot-inline` turns it off. Interactive `init` offers it under Customize only when Copilot is selected.
2. **Content.** Recommended: the same rendered core as `AGENTS.md` (including the T87 conventions section), inside the existing Copilot managed block in place of the pointer, with a one-line note that the content is copied from `AGENTS.md`. A `project-domain` block (T83) is not copied.
3. **Budget.** Recommended: the always-on estimate is unchanged (it measures one agent's load), and the review card says that inline mode is on.

## Scope
1. Verify against current Copilot docs which surfaces read `AGENTS.md` and which read only `copilot-instructions.md`; update `docs/compatibility.md` with URLs and dates.
2. Manifest field (forward-compatible per §6.2), flags in `src/main.ts`, and the Customize option.
3. `targets/copilot.ts`: render the core when inline mode is on (pure; the core text comes from the plan, not by reading `AGENTS.md`).
4. No-duplication test: exempt `.github/copilot-instructions.md` only when inline mode is on.
5. `doctor`: inline content is regenerated and compared like any managed block (`outdated` / `rules-update`); no new kind.
6. PRD §5.1, §5.4, §6.2, §13 (limitation now has a workaround); README.
7. Tests: inline on and off (snapshots), toggling off restores the pointer, the manifest round-trip, and `doctor` clean after `init --copilot-inline`.
8. `minor` changeset.

## Out of scope
- Inline modes for other agents.

## Implementation notes
- Keep both renders in one adapter; don't add a second Copilot target.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] Inline mode writes the core into `copilot-instructions.md` and turning it off restores the pointer.
- [x] Compatibility notes cite current Copilot docs.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(copilot): add opt-in inline mode`

## Notes
- Owner accepted all three recommended decisions (2026-12-14).
- Shared always-on section builder lives in `src/plan/core.ts` (used by `agents-md` and Copilot inline).
- Customize asks after agent selection when Copilot is selected; greenfield / `--yes` use flags only.
- Surfaces matrix documented in `docs/compatibility.md` from GitHub Docs (verified 2026-12-14).

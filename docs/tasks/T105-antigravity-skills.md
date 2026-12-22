# T105 · Antigravity: Workflow and Manual Skills

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M21 — Antigravity target | T104 | T121, T122 | §5.2–5.4, §13 | M |

## Goal
Antigravity users get workflows such as `/new-feature`, and manual fragments, as Antigravity skills, like the other agents.

## Context
Research on 2026-12-22 against antigravity.google/docs:
- **Skills** ([skills](https://antigravity.google/docs/skills.md)) live in `.agents/skills/<name>/SKILL.md`; legacy `.agent/skills/` is still read. Frontmatter: `name` (optional), `description` (required), and `disable-slash-command`. That last key hides a skill from the `/` menu but keeps it available to the model, which is the opposite of what agentinit needs. There is **no documented user-only option**, so the model may start a skill on its own.
- **Markdown workflows** in `.agents/workflows/` are deprecated, and skills take precedence over them ([workflows to skills](https://antigravity.google/docs/migration/workflows-to-skills.md)).
- **Shared folder:** other agents also read `.agents/skills/`. Devin Local documents it, and so do GitHub Copilot CLI and cloud agent (see `docs/compatibility.md`). Check Cursor's current docs at task time. An agent that reads both its own folder and `.agents/skills/` may list each workflow twice.

**Decided (owner, 2026-12-22):** workflows are skills, accepting that Antigravity may start one on its own.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§5.2–5.4).
1. **Duplicate listings.** Recommended: when Antigravity is selected, the Windsurf adapter writes no `.devin/skills/`, because Devin Local reads `.agents/skills/`. This follows the existing rule for Claude Code. Copilot keeps `.github/skills/`, because that is the only folder the VS Code Copilot harness documents, and accepts a double listing in Copilot CLI, as it does today with `.claude/skills/`. Cursor and Claude Code keep their current behavior. Document each remaining duplicate in `docs/compatibility.md`.
2. **Frontmatter.** Recommended: `name`, `description`, optional `argument-hint`, `disable-model-invocation: true`, and `triggers: [user]`. Antigravity ignores the last two, but Copilot and Devin Local read this folder and honor them. Workflow descriptions start with "Run only when the user asks" to reduce unprompted starts in Antigravity.
3. **Manual fragments.** Recommended: skills `agentinit-<id>` (same as Copilot and Claude Code), so they work in the CLI, which cannot mention rules.

## Scope
1. `src/targets/antigravity.ts`: workflow skills at `.agents/skills/<id>/SKILL.md` and manual skills at `.agents/skills/agentinit-<id>/SKILL.md`.
2. `src/targets/windsurf.ts`: the duplicate rule from Decision 1.
3. `src/owned-paths.ts`: both skill paths.
4. `src/ui/next-steps.ts`: add `antigravity` to `WORKFLOW_AGENTS`, so an Antigravity-only project gets the "Try a workflow" next step.
5. `--no-workflows` removes the workflow skills through the stale-file path. A Windsurf project that gains Antigravity loses its `.devin/skills/` files the same way.
6. Hand-check in the App and the CLI (record versions): `/new-feature` runs in both, and a manual skill runs. Over 3 ordinary tasks, note whether the model started a workflow skill without being asked. Record the results under **Notes** and in `docs/compatibility.md`.
7. PRD §5.2 row, §5.3 column, §5.4 format, and §13 (skills may start on their own; no user-only option).
8. Snapshot tests for Antigravity alone, Antigravity + Windsurf, and Antigravity + Claude Code; e2e `doctor` clean.
9. `minor` changeset.

## Out of scope
- Legacy Markdown workflows in `.agents/workflows/`.
- Antigravity plugins.

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] Antigravity output includes workflow and manual skills; `doctor` is clean.
- [ ] No agent selection produces two agentinit copies of the same workflow that one agent documents reading, except the documented Copilot case.
- [ ] The hand-check results are recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(targets): write antigravity workflow and manual skills`

## Notes

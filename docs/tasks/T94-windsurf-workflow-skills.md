# T94 · Windsurf Workflows Move to Skills

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M19 — 0.3 release gate | T51 | T93 | §2, §5.2, §5.4, §5.5, §13 | M |

## Goal
A project that selects Windsurf (Devin Desktop) gets each workflow as a skill Devin Local can run as `/<id>`, including `/agentinit-customize`. Re-runs remove the old `.windsurf/workflows/` files.

## Context
T93 compatibility re-verify (2026-12-16) found that current Devin Desktop no longer loads the workflow files agentinit writes:

- Changelog 3.6.22 (2026-07-29): workflows are being deprecated in favor of skills.
- Changelog 3.9.19 (2026-09-08): Cascade has been removed; Devin Local is the only agent.
- [Cascade (legacy)](https://docs.devin.ai/desktop/cascade): workflows are Cascade-only; Devin Local does not support them.
- [Devin Local Customizations](https://docs.devin.ai/desktop/devin-local/customizations): workspace skills load from `.devin/skills/<id>/SKILL.md`; `.agents/skills/` and legacy `.windsurf/skills/` are also read.

`src/targets/windsurf.ts` still writes `.windsurf/workflows/<id>.md`. Rules (`.windsurf/rules/`) and `AGENTS.md` still load. Backlog P1.7 waited for this deprecation to land. Owner (2026-12-16): T93 stays a no-go until this migration and T95 land. Same pattern as T51.

Devin CLI docs also say it reads `.claude/skills/` and `.github/skills/` ([Skills Overview](https://docs.devin.ai/cli/extensibility/skills/overview)). The Local customizations table does not list those folders. Verify at task time: writing a Windsurf skill beside a Claude or Copilot skill with the same id may list `/new-feature` twice, the bug T51 fixed for Cursor.

## Decisions (owner, before starting)
First re-verify current Devin Local / Devin CLI docs and record the URLs under **Notes**: which skill folders load, slash-only frontmatter, and whether Claude or Copilot skill folders also load. Then choose:

1. **Skill folder.**
   - **A** — Write `.devin/skills/<id>/SKILL.md` (preferred native folder).
   - **B** — Write `.windsurf/skills/<id>/SKILL.md` (legacy folder Devin Local still reads).
   - **C** — Write `.agents/skills/<id>/SKILL.md` (cross-agent folder).
   Recommended: **A**. Keep `.windsurf/workflows/` and, if unused, `.windsurf/skills/` owned only if agentinit wrote them.
2. **Slash-only invocation.** Workflows today run only when the user types the command (PRD §5.4, §5.5).
   - **A** — Set `disable-model-invocation: true`, matching Cursor and Claude skills.
   - **B** — Set Devin `triggers: [user]`.
   - **C** — Write both, if docs say unknown keys are ignored.
   Recommended: **A** if Local docs honor `disable-model-invocation`; otherwise **B**, or **C** if both are documented.
3. **Duplicates when another selected agent already writes a skill folder Devin loads.**
   - **A** — Skip Windsurf skill files when that other agent is selected (T51).
   - **B** — Always write the Windsurf skill folder and document duplicates as a known limitation.
   Recommended: **A**, after the docs confirm the overlap. Apply the same rule to T95's Copilot skills if Devin loads `.github/skills/` and T95 has already landed; if T95 has not landed, record the remaining overlap under **Notes**.
4. **Old Cascade workflow files.**
   - **A** — Stop writing `.windsurf/workflows/`. Keep those paths owned. Unedited leftovers are deleted as stale; hand-edited leftovers are backed up and removed (interactive default and `--yes`), same as T51's `.cursor/commands/`.
   - **B** — Keep writing workflow files beside the new skills for leftover Cascade installs.
   Recommended: **A**. Current Devin Desktop cannot start Cascade.

## Scope
1. **Target** (`src/targets/windsurf.ts`): emit workflows as skills according to the decisions. Manual fragments stay `.windsurf/rules/` with `trigger: manual`. The adapter must not import another adapter.
2. **Owned paths** (`src/owned-paths.ts`): add the new skill form. Keep `.windsurf/workflows/<id>.md` owned so leftovers can be deleted.
3. **Re-runs:** unedited `.windsurf/workflows/*` from earlier CLIs become stale and are deleted. Hand-edited leftovers are backed up and removed.
4. **Duplicates:** apply decision 3 using `ctx.profile.agents`.
5. **Report, review card, next steps:** Windsurf file counts match the new output. Next steps still suggest `/new-feature` when workflows exist.
6. **Docs:** `docs/compatibility.md` (Windsurf workflows row, sources, Last verified), README "What we write" table, PRD §2 Pillar 2, §5.2, §5.4. Update `docs/evals/README.md` if it lists `.windsurf/workflows/` as an agentinit tree to delete.
7. Update target, plan, owned-path, doctor, and e2e tests/snapshots, including `tests/e2e/lifecycle-0.3.test.ts`.
8. A `minor` changeset: Windsurf workflows move to skills; old `.windsurf/workflows` files are removed on the next `init` or `update`.

## Out of scope
- Copilot prompt files (T95).
- Moving Windsurf rules from `.windsurf/rules/` to `.devin/rules/`.
- Per-workflow selection.
- T93 itself.

## Implementation notes
- `targets/` is pure (`.cursor/rules/pure-modules.mdc`).
- Unpinned `doctor` on a 0.2 manifest must warn, not error, for the new skill paths (T84) and for leftover workflow files that this CLI no longer plans.
- Skill `name` must match the folder name. Frontmatter must round-trip with `yaml.parse`.

## Acceptance criteria
- [x] Decisions and verified sources recorded under **Notes** and in the PRD.
- [x] `init --yes --agents windsurf` writes one skill per workflow that Devin Local documents, with slash-only frontmatter from decision 2.
- [x] Decision 3 is applied: selecting Windsurf with an overlapping agent does not list each workflow twice, or the limitation is documented.
- [x] Re-running on a project generated with `.windsurf/workflows/` removes unedited leftovers and backs up then removes hand-edited ones.
- [x] `--no-workflows` writes no Windsurf skill files.
- [x] The "every plan path is owned" test passes.
- [x] Docs, PRD, and a `minor` changeset are updated.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
cp -r tests/fixtures/next15-src /tmp/ai-t94 && node dist/cli.js init --yes --agents windsurf --cwd /tmp/ai-t94 && find /tmp/ai-t94/.windsurf /tmp/ai-t94/.devin -type f
```

## Commit
`feat(targets): write windsurf workflows as skills`

## Notes
- **Decisions (owner, 2026-12-16):** 1A `.devin/skills/<id>/SKILL.md`; 2A `disable-model-invocation: true`; 3A skip Windsurf skills when Claude Code is selected; 4A stop writing `.windsurf/workflows/`, keep those paths owned, delete unedited leftovers, backup then remove hand-edited leftovers.
- **Review follow-up (owner, 2026-12-16):** slash-only frontmatter is 2C — write both `disable-model-invocation: true` and `triggers: [user]`. Local/CLI docs name `triggers`; Cloud docs honor `disable-model-invocation`.
- Verified sources (2026-12-16):
  - [Devin Local Customizations](https://docs.devin.ai/desktop/devin-local/customizations) — workspace skills from `.devin/skills/`; `.agents/skills/` and legacy `.windsurf/skills/` also read. Local shares CLI discovery.
  - [Devin Local](https://docs.devin.ai/desktop/devin-local) — Local is the Devin CLI harness.
  - [Skills Overview](https://docs.devin.ai/cli/extensibility/skills/overview) and [Creating Skills](https://docs.devin.ai/cli/extensibility/skills/creating-skills) — `triggers: [user]` is the Local/CLI slash-only key; CLI also reads `.claude/skills/` and `.github/skills/`.
  - [Configuration Import](https://docs.devin.ai/cli/reference/configuration/read-config-from) — Claude skills and Copilot `.github/skills/` import; Cursor import is rules and MCP only.
  - [Devin Skills](https://docs.devin.ai/product-guides/skills) — Cloud docs honor `disable-model-invocation: true` or `triggers: ["user"]`.
  - [Cascade (legacy)](https://docs.devin.ai/desktop/cascade) — workflows are Cascade-only; Devin Local does not support them.
  - Changelog 3.6.22 (2026-07-29) and 3.9.19 (2026-09-08).
- Owner first chose 2A even though Local/CLI skill docs name `triggers: [user]` and do not list `disable-model-invocation`. Cloud skills docs do list that key. After review, owner chose 2C so Local stays slash-only.
- T95 has not landed. Copilot still writes prompt files, which Devin does not import as skills. After T95 writes `.github/skills/`, Windsurf should also skip skills when Copilot is selected.
- Unpinned `doctor` warns (does not error) on leftover `.windsurf/workflows/` when `manifest.cliVersion` differs from the running CLI.
- Windsurf documented minimum raised to 3.9.19 because workflows now require Devin Local skills.
- **Bugbot follow-up (2026-12-16):** when Windsurf skips skills, Devin Local loads `.claude/skills/`. Local/CLI frontmatter lists `triggers` (default `[user, model]`) and does not list `disable-model-invocation`. Claude workflow and manual skills now also set `triggers: [user]`. Claude Code ignores unrecognized frontmatter fields.

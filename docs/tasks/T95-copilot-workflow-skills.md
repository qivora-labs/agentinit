# T95 · Copilot Workflows Move to Skills

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M19 — 0.3 release gate | T51, T90 | T93 | §2, §5.2, §5.3, §5.4, §5.5, §13 | M |

## Goal
A project that selects GitHub Copilot gets each workflow as a skill Copilot harness sessions can run as `/<id>`, including `/agentinit-customize`. Re-runs remove the old workflow prompt files. Manual Copilot fragments stay invocable on current Copilot surfaces.

## Context
T93 compatibility re-verify (2026-12-16) found that current VS Code Copilot no longer treats prompt files as the workflow format:

- [Prompt files](https://code.visualstudio.com/docs/agent-customization/prompt-files) (updated 2026-12-15): prompt files run only in Local harness sessions. Local is deprecated and will be removed by February 2027.
- [Migrate customizations](https://code.visualstudio.com/docs/agent-customization/migrate-customizations): Copilot harness sessions use agent skills and do not load `*.prompt.md` files. Conversion adds `disable-model-invocation: true`.
- [Agent Skills reference](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference): Copilot project skills live in `.github/skills/<id>/SKILL.md`. `name` must match the folder. `disable-model-invocation: true` keeps slash-only invocation. `argument-hint` is supported.
- [GitHub agent skills](https://docs.github.com/en/copilot/concepts/customizations/agent-skills): Copilot cloud agent, Copilot CLI, and IDE agent mode use skills. Project folders listed there are `.github/skills`, `.claude/skills`, or `.agents/skills`; locations depend on the surface.

Before this task, `src/targets/copilot.ts` wrote workflows to `.github/prompts/<id>.prompt.md` and manual fragments to `.github/prompts/agentinit-<id>.prompt.md`. Rules, `AGENTS.md`, and `--copilot-inline` still matched vendor docs. Owner (2026-12-16): T93 stayed a no-go until this migration and T94 landed.

Manual fragments shared the prompt-file format. If Copilot harness sessions ignored those files too, manuals were silent on current Copilot the same way workflows were. Confirmed at task time (see **Notes**).

GitHub docs said some Copilot surfaces load `.claude/skills`. VS Code's Copilot harness table lists `.github/skills` as the native project folder. Verified before skipping Copilot skills when Claude is selected: a skip that is right for cloud agent can hide workflows in VS Code (decision 4B).

## Decisions (owner, before starting)
First re-verify current VS Code and GitHub Copilot docs and record the URLs under **Notes**: skill folders per surface, slash-only frontmatter, and whether manuals as prompt files still load. Then choose:

1. **Skill folder.**
   - **A** — Write `.github/skills/<id>/SKILL.md` (VS Code Copilot native folder).
   - **B** — Write `.agents/skills/<id>/SKILL.md`.
   - **C** — Rely on `.claude/skills/` when Claude Code is selected, and write a Copilot folder only for Copilot-only projects.
   Recommended: **A** for every Copilot selection, unless docs confirm every Copilot surface agentinit documents also loads the Claude folder.
2. **Slash-only invocation.** Recommended: `name`, `description`, optional `argument-hint`, and `disable-model-invocation: true`, matching Cursor and Claude skills and the VS Code prompt-to-skill conversion.
3. **Manual fragments** (today `.github/prompts/agentinit-<id>.prompt.md`, PRD §5.3).
   - **A** — Move manuals to skills as well (`.github/skills/agentinit-<id>/SKILL.md` with `disable-model-invocation: true`), and keep the old prompt paths owned for cleanup.
   - **B** — Move workflows only; leave manuals as prompt files and document that Copilot harness sessions ignore them.
   Recommended: **A** if prompt files do not load in Copilot harness sessions.
4. **Duplicates when another selected agent already writes a skill folder Copilot loads.**
   - **A** — Skip Copilot skill files when that other agent is selected, but only if every documented Copilot surface loads the other folder.
   - **B** — Always write the Copilot skill folder.
   Recommended: **B** unless verification shows VS Code Copilot, Copilot CLI, and Copilot cloud agent all load the other folder. A missing `/new-feature` is worse than a duplicate listing.
5. **Old prompt files.**
   - **A** — Stop writing the migrated prompt paths. Keep `.github/prompts/*.prompt.md` owned. Unedited leftovers are deleted as stale; hand-edited leftovers are backed up and removed.
   - **B** — Keep writing prompt files beside the new skills until Local harness removal in February 2027.
   Recommended: **A** for every path this task migrates.

## Scope
1. **Target** (`src/targets/copilot.ts`): emit workflows, and manuals if decision 3A, as skills. Keep the Copilot instructions block and inline mode unchanged. Drop or rewrite the prompt-path collision check so a workflow id and a manual fragment cannot write the same skill path. The adapter must not import another adapter.
2. **Owned paths** (`src/owned-paths.ts`): add `.github/skills/<id>/SKILL.md`. Keep `.github/prompts/` owned for leftover cleanup.
3. **Re-runs:** leftovers at migrated prompt paths follow decision 5.
4. **Duplicates:** apply decision 4 using `ctx.profile.agents`.
5. **Report, review card, next steps:** Copilot file counts match the new output. Next steps still suggest `/new-feature` when workflows exist.
6. **Docs:** `docs/compatibility.md` (Copilot workflows row, prompt-file caveat, sources, Last verified), README "What we write" table, PRD §2 Pillar 2, §5.2, §5.3, §5.4. Update `docs/evals/README.md` if it lists `.github/prompts/` as an agentinit tree to delete.
7. Update target, plan, owned-path, doctor, and e2e tests/snapshots, including `tests/e2e/lifecycle-0.3.test.ts` and `tests/targets/copilot.test.ts`.
8. A `minor` changeset: Copilot workflows (and manuals, if migrated) move to skills; old prompt files are removed on the next `init` or `update`.

## Out of scope
- Windsurf workflow files (T94).
- Copilot inline mode (T90).
- Writing skills for Copilot surfaces that only read `.github/copilot-instructions.md` and never load project skills; document that limitation if verification finds it.
- T93 itself.

## Implementation notes
- `targets/` is pure (`.cursor/rules/pure-modules.mdc`).
- Unpinned `doctor` on a 0.2 manifest must warn, not error, for the new skill paths (T84).
- Skill `name` must match the folder name and stay within Copilot's 64-character limit. Frontmatter must round-trip with `yaml.parse`.
- T94 may land first or second. If Devin Local loads `.github/skills/`, record that overlap under **Notes** so T94 or a rebase can apply its duplicate rule.

## Acceptance criteria
- [x] Decisions and verified sources recorded under **Notes** and in the PRD.
- [x] `init --yes --agents copilot` writes one skill per workflow under the folder from decision 1, with slash-only frontmatter.
- [x] Manual Copilot fragments follow decision 3; they are not left unloadable on current Copilot harness sessions unless the owner chose 3B.
- [x] Re-running on a project generated with the old prompt files removes unedited leftovers at migrated paths and backs up then removes hand-edited ones.
- [x] `--no-workflows` writes no Copilot workflow skills; manuals still follow decision 3.
- [x] `--copilot-inline` still copies the always-on core into `.github/copilot-instructions.md`.
- [x] The "every plan path is owned" test passes.
- [x] Docs, PRD, and a `minor` changeset are updated.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
cp -r tests/fixtures/next15-src /tmp/ai-t95 && node dist/cli.js init --yes --agents copilot --cwd /tmp/ai-t95 && find /tmp/ai-t95/.github -type f
```

## Commit
`feat(targets): write copilot workflows as skills`

## Notes
- **Decisions (owner, 2026-12-17):** 1A `.github/skills/<id>/SKILL.md` for every Copilot selection; slash-only frontmatter `name`, `description`, optional `argument-hint`, `disable-model-invocation: true`; 3A move manuals to `.github/skills/agentinit-<id>/SKILL.md` and keep old prompt paths owned for cleanup; 4B always write the Copilot skill folder; 5A stop writing migrated prompt paths, keep `.github/prompts/*.prompt.md` owned, delete unedited leftovers, backup then remove hand-edited leftovers.
- Verified sources (2026-12-17):
  - [Prompt files](https://code.visualstudio.com/docs/agent-customization/prompt-files) — prompt files run only in Local harness sessions; Local is deprecated and will be removed by February 2027.
  - [Migrate customizations](https://code.visualstudio.com/docs/agent-customization/migrate-customizations) — Copilot harness sessions use skills and do not load `*.prompt.md`; conversion adds `disable-model-invocation: true`. Native skill destinations are `.github/skills` or `.agents/skills`.
  - [Agent Skills reference](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference) — VS Code Copilot project skills live in `.github/skills/`; `name` must match the folder and stay within 64 characters; `disable-model-invocation` and `argument-hint` are supported. Deprecated Local also reads `.claude/skills/` and `.agents/skills/`.
  - [Use Agent Skills in VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills) — `disable-model-invocation: true` keeps slash invocation and blocks auto-load.
  - [VS Code 1.109](https://code.visualstudio.com/updates/v1_109) — Agent Skills generally available and usable as slash commands.
  - [GitHub agent skills](https://docs.github.com/en/copilot/concepts/customizations/agent-skills), [CLI skills](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills), [cloud/IDE skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills), [customization cheat sheet](https://docs.github.com/en/copilot/reference/customization-cheat-sheet) — GitHub surfaces list `.github/skills`, `.claude/skills`, or `.agents/skills`; locations depend on the surface. Prompt files are not supported on GitHub.com or Copilot CLI. Eclipse and Xcode do not support agent skills.
  - [Copilot CLI command reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference) — documents `disable-model-invocation` and `argument-hint`.
- Manuals as prompt files do not load in Copilot harness sessions, so they moved to skills with the `agentinit-` prefix. `name` is `agentinit-<id>` so it matches the folder.
- Copilot always writes `.github/skills/` when selected, including with Claude Code. Surfaces that also load `.claude/skills/` may list `/new-feature` twice.
- Devin CLI imports `.github/skills/`. Selecting Windsurf with Copilot and without Claude Code may list each workflow twice until Windsurf skips skills when Copilot is selected. That skip is outside T95 scope.
- Unpinned `doctor` warns (does not error) on leftover `.github/prompts/` and on unrecorded `.github/skills/` when `manifest.cliVersion` differs from the running CLI.
- Copilot documented minimum raised to 1.109 because workflows now require slash-command skills.

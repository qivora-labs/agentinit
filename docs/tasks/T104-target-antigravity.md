# T104 · Antigravity Target: Agent Selection and Scoped Rules

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M21 — Antigravity target | — | T105 | §3.3, §4.3, §4.4, §5.1–5.4, §6.2 | M |

## Goal
Antigravity is a fifth agent. It reads the root `AGENTS.md` natively, so it needs no entry file. When it is selected, agentinit writes scoped rules as native Antigravity rule files under `.agents/rules/`.

## Context
Backlog P3.3, narrowed to Antigravity only (owner, 2026-12-22). Research on 2026-12-22 against antigravity.google/docs (App v2.42.0, released 2026-12-17; IDE and CLI version numbers not published):
- **Surfaces:** a desktop App, IDE extensions, a CLI (`agy`), Mobile, and Web. All of them read the same project files.
- **Always-on:** Antigravity reads `AGENTS.md` and the `.agents/` folder in the workspace folder and in each parent folder up to the repository root. It does not read subfolders below the workspace folder. It ignores `CLAUDE.md` ([customization discovery](https://antigravity.google/docs/customization-discovery.md), [Claude Code migration](https://antigravity.google/docs/migration/claude-code.md)).
- **Rules** ([rules](https://antigravity.google/docs/rules.md)):
  - Rules live in `.agents/rules/*.md`. The folder is read flat: subfolders are ignored unless registered in `.agents/rules.json`.
  - Frontmatter `trigger` is required and is one of `always_on`, `model_decision`, `glob`, or `manual`. `description` is required for `model_decision`. `globs` (singular `glob` also accepted) is one comma-separated string, quoted when it starts with `*`.
  - A file with no frontmatter or an unknown trigger is **silently discarded**.
  - A single rule file over 24,000 bytes is truncated. Global and `always_on` rules share a 20,000-token budget.
  - The docs do not say where globs are anchored. The Cursor migration guide prefixes relative paths with `**/`.
  - The Antigravity CLI does not support rule mentions, so `manual` rules work only in the App and IDE.
  - `@[label](path)` inlines a file. A plain `@filename` does not, so the `@` text already in generated content is safe.
- **Folder names:** `.agents/` is current. Legacy `.agent/`, `_agents/`, and `_agent/` are still recognized ("Use `.agents/` for new projects"). The rename happened around Antigravity 1.18–1.19 (February–March 2026).
- **Other agents' files:** Antigravity does not read `.claude/`, `.cursor/`, or `.windsurf/`. It offers one-time import and conversion instead. Its rule format matches Windsurf's (`trigger`, `globs`, `description`), so `src/targets/windsurf.ts` is the model for this adapter.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD.
1. **Agent id and label.** Recommended: id `antigravity`, label "Antigravity".
2. **Default selection.** Recommended: Antigravity is preselected only when `.agents/rules/`, `.agents/workflows/`, or a legacy `.agent/` folder exists. A `.agents/skills/` folder alone is not a signal, because other agents also read it. With no agent files the default stays the four existing agents, so existing projects' output is unchanged and `--yes` doesn't add Antigravity on its own. `--agents antigravity` adds it.
3. **Glob form.** Recommended: write globs as fragments declare them (relative to the repository root, as for Windsurf), after a hand-check that a `src/**/*.ts` rule loads when editing `src/x.ts` with the repository root open. If the check shows another anchor, stop and ask before changing the form.
4. **Manual fragments.** Recommended: skills `agentinit-<id>` (T105), not `trigger: manual` rules, because the CLI cannot mention rules. This task writes only `glob` and `auto` fragments.
5. **Size limit.** Recommended: a generated rule file of 24,000 bytes (UTF-8) or more is a plan error, like Windsurf's 12,000-character check, because Antigravity truncates without warning.

## Scope
1. `AgentTarget` gains `'antigravity'`. This is a closed manifest field, so it needs a minor release; a 0.3 CLI reading it gets the upgrade message (T57). Update `--agents` help and suggestions.
2. `src/targets/antigravity.ts`: `glob` fragments become `trigger: glob` with `globs`, and `auto` fragments become `trigger: model_decision` with `description`, at `.agents/rules/agentinit-<id>.md`. No always-on output. Move the YAML scalar, frontmatter, and document helpers that `windsurf.ts` already has into a shared module in `src/targets/` instead of copying them.
3. `src/owned-paths.ts`: `.agents/rules/agentinit-*.md`.
4. `src/detect/existing-agents.ts`: preselection per Decision 2.
5. Agent picker and report grouping (`src/ui/`); next-steps copy.
6. `doctor` checks the rule files like other targets' (`missing`, `edited`, stale). Add a test that every generated rule file has frontmatter with a known `trigger`, since Antigravity drops files without one.
7. Hand-check in the App or IDE (record the version): a glob rule loads when editing a matching file (Decision 3), and a `model_decision` rule is offered for a matching task. Record the results under **Notes** and in `docs/compatibility.md`.
8. `docs/compatibility.md`: an Antigravity section (surfaces, version checked, sources, dates). PRD §4.3, §4.4, §5.1–5.4, §6.2; README agent table.
9. Tests: snapshot with Antigravity selected, preselection, the size limit, YAML quoting of globs and descriptions.
10. `minor` changeset.

## Out of scope
- Workflow and manual skills (T105).
- Monorepo glob prefixes (T100 in v0.5 applies them to every target, Antigravity included).
- Migrating a legacy `.agent/` folder, or writing `.agents/rules.json`.
- Legacy Markdown workflows in `.agents/workflows/` (deprecated by Antigravity).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] `init --agents antigravity --yes` writes `.agents/rules/agentinit-<id>.md` files with valid frontmatter; `doctor` is clean.
- [ ] Existing projects without Antigravity files produce byte-identical output.
- [ ] The hand-check results are recorded.
- [ ] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(targets): add the antigravity target`

## Notes

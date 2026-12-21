# T81 · Team Fragments: Load, Validate, and Merge

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M15 — Team fragments and customization | — | T82 | §4.4, §7, §9 | M |

## Goal
Markdown fragments in a project's `.agentinit/fragments/*.md` load with the same schema as bundled fragments, are validated with the same content checks, and merge into the registry. A team fragment with the same id as a bundled one replaces it.

## Context
Backlog P2.2. Today the only way to customize generated rules is to edit managed content, and `doctor` then reports `edited` (T43). `src/registry/load.ts` loads the bundled `registry/` folder (`loadRegistry(dir)`); folder names fix each fragment's category (`locationErrors`). `src/registry/check.ts` (`checkFragments`) holds the content checks that `pnpm registry:check` runs.

**Owner decision (2026-11-30):** a team fragment whose `id` matches a bundled fragment **replaces** it completely (frontmatter and body). There is no merge or extend.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§4.4 and a new team-fragments paragraph under §7 v0.3 or §9).
1. **Layout.** Recommended: flat `.agentinit/fragments/<id>.md`; the category comes from frontmatter (no folder rule). Alternative: mirror `registry/` subfolders.
2. **`sources` and `verifiedAt`.** These are required for bundled fragments. Recommended: optional for team fragments, and the six-month freshness warning is skipped. Team rules often have no public source.
3. **`scope: always`.** Recommended: allowed; the text counts toward the always-on budget and the existing `always-on-tokens` warning covers it.
4. **Workflow fragments.** Recommended: allowed (`category: workflow`), compiled like bundled workflows.
5. **Invalid team fragment.** Recommended: `init`, `update`, `add`, and `remove` exit `1` naming the file and the problem; `doctor` reports a new error kind `team-fragment-invalid` (T82). Warnings from `checkFragments` (for example a missing picker `hint`) are shown, not fatal. Line-budget failures are errors.

## Scope
1. A loader for `<root>/.agentinit/fragments/*.md` that reuses `parse.ts` and the schema. No folder → empty list.
2. Run `checkFragments` on team fragments with the relaxations from Decision 2; errors become a typed result the commands can report (no throwing from pure code).
3. Pure merge: `mergeRegistries(bundled, team)` returns one `Registry`, where each fragment records its `source: 'bundled' | 'team'` and `replaces` when it shadows a bundled id. `requires` / `conflicts` references are checked against the merged id set.
4. Team fragment outputs use the same `agentinit-<id>` names as bundled ones, so `src/owned-paths.ts` needs no change. Confirm this in a test.
5. Tests: no folder; valid rule and workflow fragments; replacing a bundled id; a schema error; a missing required section; a dangling `requires`; ids that collide inside the team folder.

## Out of scope
- Wiring into commands, `list`, `doctor`, and the manifest (T82).
- Remote registries (v0.5+).

## Implementation notes
- Only `load.ts` / `locate.ts` (or a new loader file listed in `ARCHITECTURE.md`) may read disk; the merge and checks stay pure.
- Team fragments live in `.agentinit/`, which is not an owned output: agentinit never writes or deletes them. `remove --all` keeps `.agentinit/` when the folder isn't empty; confirm that `fragments/` counts as not empty.
- Update the folder map in `ARCHITECTURE.md` if a file is added.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] Team fragments load, validate, and merge with bundled fragments; replacement by id works.
- [x] Invalid team fragments produce readable errors with the file path.
- [x] No changeset yet (not wired to commands); T82 adds it.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm registry:check
```

## Commit
`feat(registry): load and validate team fragments`

## Notes
Owner confirmed recommended decisions (2026-12-04):
1. **Layout:** flat `.agentinit/fragments/<id>.md`; category from frontmatter.
2. **`sources` / `verifiedAt`:** optional for team; six-month freshness warning skipped.
3. **`scope: always`:** allowed; counts toward always-on budget.
4. **Workflow fragments:** allowed.
5. **Invalid team fragment:** typed errors with file path (commands/`doctor` wire-up in T82); content-check warnings (e.g. missing `hint`) non-fatal; line-budget failures are errors.

`remove --all` keeps `.agentinit/` when `fragments/` still has files (`finishAgentinitDir`).

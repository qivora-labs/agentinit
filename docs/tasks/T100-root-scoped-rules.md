# T100 · Root Scoped Rules with Package-Prefixed Globs

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | T97, T98 | T101 | §4.4, §5.2, §5.4, §8.1 | L |

## Goal
In a monorepo, every scoped rule and workflow is written once in the root agent folders, and each rule's globs are prefixed with the paths of the packages that selected it.

## Context
Owner decision (2026-12-22): nested core + root rules. Root-level globs are relative to the repository root in Claude Code (`paths`) and VS Code Copilot (`applyTo`), and implied by the Cursor and GitHub Copilot examples. Devin / Windsurf `globs` have no documented base (research 2026-12-21), and neither do Antigravity `globs` (research 2026-12-22). Antigravity also reads the root `.agents/rules/` when a package folder is opened as the workspace, so a prefixed glob may not match there if globs are anchored at the workspace. Nested rule and skill folders are documented only for some agents, so they are not used.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§5.4).
1. **Same fragment in several packages.** Recommended: one rule file (`agentinit-<id>`) whose globs are the union of each package's prefixed globs, when the rendered body is identical for every package. When bodies differ (placeholders such as `{{scripts.test}}` or `{{moduleSystem}}` render differently), write one file per package: `agentinit-<id>--<pkg-slug>` (slug = package path with `/` → `-`).
2. **Length limits.** Recommended: when a joined glob string would push a Windsurf file over 12,000 characters, an Antigravity file over 24,000 bytes (T104), or a Copilot `applyTo` over the limit found in current docs, split that rule into per-package files (same naming as above) instead of failing.
3. **Language expansion.** Recommended: expand each package's globs for that package's language before prefixing (a JavaScript package and a TypeScript package selecting `vitest` get different patterns).

## Scope
1. `src/plan/`: prefix rendered globs with `{{pkg}}`, merge across packages, and split per Decisions 1–2. Fragments keep declaring globs without a package prefix.
2. Workflows and manual fragments: once at the root, unchanged.
3. Verify the Devin / Windsurf and Antigravity glob base by hand (a rule on a prefixed glob loads when editing a file in that package). For Antigravity, check with the repository root open and with the package folder open. Record the results and agent versions under **Notes** and in `docs/compatibility.md`.
4. Tests: merge, per-package split, the Windsurf length split, mixed languages, and forward slashes on Windows.

## Out of scope
- Per-package rule folders (`apps/web/.cursor/rules/`).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] A fragment selected in two packages with identical bodies produces one file with both packages' globs.
- [ ] Windsurf files stay under 12,000 characters on a 10-package fixture.
- [ ] Single-project output is unchanged.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(plan): prefix scoped rule globs with workspace package paths`

## Notes

# T87 · Project Conventions Section in `AGENTS.md`

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M16 — Project conventions | T86 | T91, T92 | §5.1, §4.4 | M |

## Goal
The always-on core in `AGENTS.md` gains a short "Project conventions" section built from T86's facts, within the token budget.

## Context
PRD §5.1 lists what goes in the always-on core (commands, architecture summary, language rules, `scope: always` fragments). This adds one generated section. It changes `AGENTS.md` for most existing projects, so it is one of the two planned output changes in 0.3 (see the invariant in [`README.md`](README.md)). Unpinned `doctor` shows that as `rules-update` (warning) because the CLI versions differ.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §5.1.
1. **Placement.** Recommended: right after "Project commands", with the heading `## Project conventions`, and in the table of contents.
2. **Wording.** Recommended: directive bullets in registry style, for example *"**PREFER** the `@/*` alias over relative imports across folders."*, *"**ALWAYS** put tests next to the file they test (`*.test.ts`)."*, *"**ALWAYS** run `pnpm lint` (ESLint) and format with Prettier before finishing."* One bullet per detected fact; no section when no fact is detected. Alias bullets use `compilerOptions.paths` keys only (no `→ target`); target arrows are a later tune if T86 gains them.
3. **Budget.** Recommended: at most about 120 tokens; when a project has many aliases, list the first three and say how many more.

## Scope
1. Render the section in `src/targets/agents-md.ts` (or a `plan/` helper), pure, from `profile.conventions`.
2. Respect `{{packageManager}}`-style command rendering already used for project commands.
3. Copilot inline mode (T90) inlines the whole core, so it picks this up; no extra work here.
4. Update snapshots for every fixture; check the always-on estimate in the e2e output test stays under budget.
5. PRD §5.1; README "What you get".
6. Tests: one rendering test per fact, one with no facts (no section), and the alias cap.
7. `minor` changeset (generated output changes).

## Out of scope
- Per-target scoped rules about conventions.

## Implementation notes
- Ordering and wording are fixed strings, not templates in registry content, so they don't need a fragment; keep them in one place so T92 can tune them.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] Fixtures with conventions get the section; fixtures without them are byte-identical to before.
- [x] Always-on estimate stays under budget on every fixture.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
node dist/cli.js doctor
```

## Commit
`feat(agents-md): add project conventions section`

## Notes
Owner accepted all recommended decisions (2026-12-10); recorded in PRD §5.1 **Project conventions**.

Only `next15-src-js` among the e2e snapshot fixtures gained the section (jsconfig `@/*`). Other snapshot fixtures stayed byte-identical. Soft section budget (~120 tokens) covered by unit test; e2e output asserts always-on ≤ 1,500 on every snapshot fixture.

Biome-only lint bullets use the package-manager `lint` command when that script exists (same form as Project commands); otherwise the prose fallback.

# T97 · Monorepo Profile

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M20 — Monorepo support | T96 | T98, T99, T100 | §3.3, §4.3 | L |

## Goal
Detection at a monorepo root returns one profile per workspace package plus the facts shared by the whole repository, so the plan can write a nested core per package and root rules with package-prefixed globs.

## Context
Owner decision (2026-12-22): **nested core + root rules** (PRD §7 v0.5). Each package gets its own `AGENTS.md`; scoped rules and workflows are written once at the root. `detectProject` already works inside a package (T55 resolves versions and the package manager from the lookup root), so per-package detection should reuse it rather than fork it.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (§3.3, §4.3).
1. **Shape.** Recommended: a new `DetectionResult` variant `{ mode: 'monorepo', root, tool, packageManager, rootScripts, packages: { path, draft, notices, warnings }[] }`. `ProjectProfile` gains an optional `pkgPath` (`''` for a single project); `isMonorepo` keeps its meaning.
2. **Root facts.** Recommended: package manager, root `package.json` scripts (`build`, `dev`, `lint`, `test`, `typecheck` that exist), root lint/format tools, existing agent files, and git location are detected once at the root. Language, framework, libraries, layout, architecture, and conventions are per package.
3. **Packages with no supported stack.** Recommended: included with base rules (PRD §3.6), the same as a single project; *Customize* (T101) can leave a package out.

## Scope
1. `detectProject` at a root: call `listWorkspacePackages` (T96), then run the existing per-project detection for each package with the monorepo root as the lookup root.
2. Root-level detection of the shared facts above, without double-counting packages' files (layout and conventions scans stay inside each package).
3. The `{{pkg}}` placeholder (PRD §7 v0.5): the package path with a trailing slash (`apps/web/`), empty for a single project. Add it to `src/plan/placeholders.ts` and the placeholder docs in PRD §4.4; `check-registry` accepts it.
4. Time budget: measure detection on a 10-package synthetic monorepo; record timings under **Notes** (PRD §8.1).
5. Unit tests for each part; fixture with a Next.js app, a React + Vite app, an Express API, and a plain TypeScript library.

## Out of scope
- Manifest shape (T98), plan output (T99, T100), and prompts (T101).
- Per-package agent selection (agents are chosen once for the repository).

## Implementation notes
- Keep `commands/` callers compiling: until T101, `init` still exits `1` at a root, so the new variant may be handled with the existing error there.
- Notices are prefixed with the package path when shown (`apps/web: tailwindcss@3 detected — no matching rules yet.`).

## Acceptance criteria
- [ ] Decisions recorded under **Notes** and in the PRD.
- [ ] The fixture yields one draft per package with the expected frameworks and libraries.
- [ ] `{{pkg}}` renders and passes `check-registry`.
- [ ] No changeset (no user-visible change yet).

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(detect): build a profile for each workspace package`

## Notes

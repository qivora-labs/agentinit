# T86 · Detect Project Conventions

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M16 — Project conventions | — | T87 | §3.3, §4.3, §8.1 | L |

## Goal
Detection finds four project conventions without an LLM and adds them to the profile: path aliases, where tests live, lint and format tools, and the dominant import style.

## Context
Backlog P2.4 (approved for 0.3 on 2026-11-30). Apart from folder names and scripts, generated content is generic; this is the biggest gap compared with agent-native `/init` commands. Facts already available: `compilerOptions.paths` from tsconfig or jsconfig (`src/detect/typescript.ts`), the module system (T69), and the layout scan (`src/detect/layout.ts`). PRD §8.1 sets a time budget for `init`, so file sampling must be bounded.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD (new subsection under §3.3).
1. **Sampling limits.** Recommended: read at most 200 source files and at most 64 KB of each, skipping `node_modules`, build output, and gitignored folders the layout scan already skips. Stop early once the import-style ratio is settled.
2. **Import style threshold.** Recommended: report "alias" or "relative" only when one style is at least 70% of cross-folder imports in the sample; otherwise report nothing (no guess).
3. **Test location.** Recommended: `colocated` (`*.test.*` / `*.spec.*` next to sources), `separate` (a top-level `tests/`, `test/`, or `__tests__/` holds most tests), or `mixed` / unknown (not reported).
4. **Lint and format tools.** Recommended: detect ESLint (flat or legacy config), Biome, Prettier, and oxlint from config files and `package.json` keys and devDependencies; report each with its config file path.
5. **Manifest.** Recommended: facts are **not** stored in the manifest. `doctor` regenerates `AGENTS.md` and reports drift as `outdated` when a convention changes, so there's no new kind.

## Scope
1. `src/detect/conventions.ts` (read-only), wired in `detect/index.ts`, returning a `ProjectConventions` type at the `src/` root (shared by detect and plan).
2. Add `conventions` to `ProjectProfile` (or the draft) with every field optional, so an unknown fact renders nothing.
3. Time-box the scan with the limits above; measure on the largest fixture and record timings under **Notes**.
4. Fixtures: add or extend fixtures for aliases with alias-dominant imports, colocated tests, a separate `tests/` folder, ESLint plus Prettier, and Biome.
5. Unit tests for each detector, including the "no clear winner" cases.

## Out of scope
- Rendering (T87).
- Monorepo per-package conventions (v0.4).

## Implementation notes
- Parse imports with a small regex over `import … from '…'`, `export … from '…'`, and `require('…')`; no AST dependency (PRD §4.2 dependency list).
- Sort and normalize every list with `compareText` so output is stable across operating systems.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] Each convention is detected on its fixture and omitted when unclear.
- [x] Scan limits are enforced and covered by a test.
- [x] No changeset (no output change yet); T87 adds it.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(detect): detect project conventions`

## Notes
Owner accepted all recommended decisions (2026-12-09); recorded in PRD §3.3 **Project conventions**.

Timings (Apple Silicon, cold-ish process via `tsx`):
- Largest committed fixture (`aliases-dominant`, 4 sources): ~0.34 ms avg.
- Synthetic project at the 200-file cap: ~2.3 ms once.

# T83 · User-Owned `project-domain` Block

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M15 — Team fragments and customization | — | T85 | §2 Pillar 5, §6.1, §6.5, §6.6 | M |

## Goal
`AGENTS.md` can hold a managed `project-domain` block whose content belongs to the user: agentinit recognizes its markers, never rewrites or hashes its content, and `doctor` never reports it as edited.

## Context
Backlog P2.3 and PRD Pillar 5: the `/agentinit-customize` workflow (T85) has the user's own agent interview them and write domain rules into `<!-- agentinit:begin id=project-domain -->` … `<!-- agentinit:end id=project-domain -->`. Today every managed block is agentinit-owned: hashed in the manifest, regenerated, and reported as `edited` when changed. `src/io/managed-block.ts` parses blocks; `src/owned-paths.ts` (`isOwnedBlockKey`) limits block keys.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §6.1 and §6.6.
1. **Who creates the block.** Recommended: agentinit never creates it; the workflow (or a person) adds the markers. Alternative: `init` writes an empty placeholder block.
2. **Placement.** Recommended: in `AGENTS.md` only, so every agent sees it, and agentinit never moves it. When regenerating the `core` block, any `project-domain` block is left byte-for-byte unchanged, wherever it is.
3. **`remove --all`.** Recommended: keep the block and its content (it is user content) and remove only the `core` block; the file is then not empty, so it is kept.
4. **Budget.** Recommended: the block's tokens count toward the always-on estimate shown in the report, and over-budget raises the existing `always-on-tokens` warning, with a message that names the domain block.

## Scope
1. A list of user-owned block ids (only `project-domain` for now), shared by io, doctor, and the planner.
2. Manifest: no `files` entry for user-owned blocks; a manifest that has one from a hand edit is ignored for that key.
3. Apply: upserting `core` keeps a `project-domain` block unchanged; adoption and backup-and-replace keep it too.
4. `doctor`: no `missing` / `edited` / `outdated` for user-owned blocks. Duplicate or unbalanced `project-domain` markers are reported with the existing marker-parse error.
5. Token estimate includes the domain block (Decision 4).
6. PRD §6.1, §6.5, §6.6.
7. Tests: `init` re-run with a domain block present (unchanged bytes); `doctor` with an edited domain block (clean); `remove --all` (Decision 3); backup and replace; over-budget warning.
8. `minor` changeset.

## Out of scope
- The workflow content (T85).

## Implementation notes
- Keep the marker grammar unchanged: `project-domain` is just a block id.
- Marker-in-fenced-code rules (§6.1) apply as before.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] A `project-domain` block survives `init`, `update`, backup and replace, and (per Decision 3) `remove --all`.
- [x] `doctor` never reports it as edited, missing, or outdated.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(io): treat the project-domain block as user-owned`

## Notes
Owner decisions (2026-12-08), all recommended:
1. Agentinit never creates the block; the customize workflow or a person adds the markers.
2. Placement is `AGENTS.md` only; regenerating `core` leaves `project-domain` byte-for-byte unchanged.
3. `remove --all` keeps the block and its content; only agentinit-owned blocks are removed.
4. Domain tokens count toward the always-on estimate; over-budget `always-on-tokens` names the domain block.

Recorded in PRD §6.1, §6.2, §6.5, and §6.6.

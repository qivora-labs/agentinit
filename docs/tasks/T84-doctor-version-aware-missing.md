# T84 · Version-Aware `missing` for New Outputs

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M15 — Team fragments and customization | — | T85 | §6.5 | S |

## Goal
When a newer CLI plans a file or block that the manifest has never recorded, `doctor` warns instead of failing CI, the same way T49 handled rule text and T71 handled `unselected`.

## Context
Found during 0.3 planning (2026-11-30). `src/doctor/checks.ts` (`missingFile`, `missingBlock`) always reports `missing` as an **error**. T85 adds an `/agentinit-customize` workflow file to every target, so every 0.2 project that runs an unpinned `npx @agentinit/cli doctor` would exit `2` on the day 0.3 ships, with no repository change. The README promises that unpinned runs only warn about rule updates.

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §6.5.
1. **Kind.** Recommended: keep the `missing` kind; severity is **warning** when CLI versions differ **and** the path (or `path#block`) is not in `manifest.files`. A file the manifest records that was deleted stays an **error** regardless of version.
2. **Message.** Recommended: *"`.claude/skills/agentinit-customize/SKILL.md` is new in agentinit \<running\> and hasn't been generated yet."* Fix: `npx @agentinit/cli@<running> init` (same directional split as `unselected` when the running CLI is older).

## Scope
1. `doctor/checks.ts`: pass `manifest.files` keys (or a predicate) and `DoctorCliVersions` into the missing check; choose the severity as in Decision 1, reusing `cliVersionsDiffer`.
2. Keep `--json` `severity` and TTY grouping consistent; `SEVERITY_FOR_KIND` may become a function, as in T71.
3. PRD §6.5 table and text.
4. Tests: older `cliVersion` and an unrecorded planned file → exit `0`, warning; same version → exit `2`; older `cliVersion` and a recorded file deleted → exit `2`.
5. `minor` changeset (severity change visible in `--json`).

## Out of scope
- The customize workflow itself (T85).

## Implementation notes
- `doctor/checks.ts` stays pure.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] A new output from a newer CLI is a warning; a deleted recorded file is still an error.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`fix(doctor): warn on outputs that are new in a newer cli`

## Notes
- **Kind (2026-12-08):** keep `missing`; warning when CLI versions differ and the path / `path#block` is not in `manifest.files`; recorded-then-deleted stays error.
- **Message (2026-12-08):** *"<path> is new in agentinit \<running\> and hasn't been generated yet."* Fix `npx @agentinit/cli@<running> init`; when running is older than the manifest, fix asks to run doctor with the manifest version or newer (same split as `unselected`).

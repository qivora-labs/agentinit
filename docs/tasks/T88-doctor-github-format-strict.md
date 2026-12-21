# T88 · `doctor --format github` and `--strict`

| Milestone | Depends on | Unblocks | PRD | Size |
| :--- | :--- | :--- | :--- | :--- |
| M17 — `doctor` for CI | — | T91 | §3.1, §6.5 | M |

## Goal
In GitHub Actions, `doctor` problems show as annotations on the files they concern, and teams that want a stricter check can make warnings fail the build.

## Context
Backlog P2.5. **Owner decision (2026-11-30):** ship GitHub annotations and `--strict`; no SARIF and no separate GitHub Action in 0.3. A documented workflow step (`npx @agentinit/cli doctor --format github`) replaces the Action. `DoctorIssue` already carries `kind`, `severity`, an optional `path` (`path#blockId` for blocks), `message`, and `fix` (`src/doctor/checks.ts`).

## Decisions (owner, before starting)
Record the answers under **Notes** and in the PRD §6.5.
1. **Flag shape.** Recommended: `--format <text|github>` on `doctor` only (default `text`); `--json` stays as it is and can't be combined with `--format github` (exit `1` with a readable error).
2. **What `github` prints.** Recommended: one `::error` / `::warning` workflow command per issue (`file=` from `path` without `#blockId`, `title=agentinit <kind>`, message plus fix), then the normal plain-text summary so the job log stays readable.
3. **Auto-detect.** Recommended: no automatic switch on `GITHUB_ACTIONS`; the flag is explicit.
4. **`--strict`.** Recommended: warnings count as errors for the exit code (`2`) and for `--json` `ok`; each issue's `severity` field is unchanged.

## Scope
1. Parse `--format` and `--strict` on `doctor` (`src/main.ts`), with `closestMatch` suggestions for an unknown format.
2. A pure formatter for GitHub workflow commands, with escaping for `%`, `\r`, `\n`, `:`, and `,` as GitHub documents. Check the escaping rules against the current GitHub docs and add the URL under **Notes**.
3. `--strict` exit-code logic in `commands/doctor.ts`.
4. README "`doctor` in CI": a copy-paste workflow step; PRD §3.1 flags table and §6.5.
5. Tests: formatter escaping; block paths; issues without a path; `--strict` with only warnings (exit `2`, `ok: false`); `--format github --json` (exit `1`).
6. `minor` changeset.

## Out of scope
- SARIF, a GitHub Action, and annotations for other CI systems.
- The fragment-update check (T89).

## Implementation notes
- Workflow commands go to stdout.
- `doctor/checks.ts` stays pure; formatting lives in `ui/` or `doctor/`, not in `commands/`.

## Acceptance criteria
- [x] Decisions recorded under **Notes** and in the PRD.
- [x] `doctor --format github` prints valid workflow commands for every issue.
- [x] `doctor --strict` fails on warnings.
- [x] A `minor` changeset exists.

## Verify
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Commit
`feat(doctor): add github annotations and strict mode`

## Notes
Owner confirmed the four recommended decisions (2026-12-11):

1. `--format <text|github>` on `doctor` only (default `text`); `--json` cannot combine with `--format github` (exit `1`).
2. One `::error` / `::warning` per issue (`file=` without `#blockId`, `title=agentinit <kind>`, message + fix), then the plain-text summary.
3. No auto-detect from `GITHUB_ACTIONS`.
4. `--strict`: warnings fail exit/`ok`; `severity` fields unchanged.

Workflow-command shape and escaping follow GitHub's docs and `@actions/core` (`escapeData` / `escapeProperty`: `%`→`%25`, `\r`→`%0D`, `\n`→`%0A`, and for properties also `:`→`%3A`, `,`→`%2C`):
https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/workflow-commands-for-github-actions

# ARCHITECTURE.md — `@agentinit/cli`

Where code belongs in this repository and which modules may depend on which. Hand-written; describes the planned v0.1 layout from [`docs/PRD.md`](docs/PRD.md) §4.

## Pipeline

```text
detect ──► resolve ──► plan ──► apply
(disk)     (pure)      (pure)   (disk)
```

`commands/` orchestrate the pipeline; `ui/` handles all interaction. `--dry-run` and `doctor` stop before `apply` writes anything.

## Folder Map

| Path | Responsibility | May touch disk | May prompt/print |
| :--- | :--- | :---: | :---: |
| `src/cli.ts` | Process entry: calls `run()`, sets exit code, listens for `SIGINT` | — | — |
| `src/interrupt.ts` | SIGINT flag. Defers exit while temp files exist so `apply` can delete them | — | — |
| `src/main.ts` | Argument parsing (`cac`), `RunContext`, error → exit code mapping | `stat` for `--cwd` | via `ui/` |
| `src/commands/` | One file per command; orchestration only | ✓ | via `ui/` |
| `src/detect/` | Read the project: packages, tsconfig, layout, conventions, workspaces, agent files | ✓ (read-only) | — |
| `src/registry/` | Fragment schema, parsing, loading (`load.ts`, `load-team.ts`, `locate.ts`), pure merge (`merge.ts`), resolution (`resolve.ts`), content checks (`check.ts`) | only `load.ts`, `load-team.ts`, `locate.ts` | — |
| `src/plan/` | Placeholder rendering, token estimates, `buildPlan` | — | — |
| `src/targets/` | One adapter per output (`agents-md`, `architecture-md`, `cursor`, `claude`, `windsurf`, `copilot`, `antigravity`), plus `frontmatter.ts` (YAML frontmatter helpers adapters share) | — | — |
| `src/io/` | Hashing, manifest, managed blocks, change computation, apply | ✓ | — |
| `src/doctor/` | Pure drift checks used by `commands/doctor.ts` | — | — |
| `src/ui/` | Logger, `Prompter`, wizard, summary, formatting | — | ✓ |
| `src/types.ts`, `src/errors.ts`, `src/exit-codes.ts`, `src/context.ts` | Shared contracts | — | — |
| `src/compare-text.ts` | Code-unit string order shared by resolve, plan, targets, and the summary | — | — |
| `src/owned-paths.ts` | Which relative paths agentinit may write or delete (PRD §5.2); shared by manifest validation and apply | — | — |
| `registry/` | Bundled rule and workflow fragments (content, not code) | — | — |
| `scripts/` | Repo tooling run with `tsx` (`check-registry.ts`, `smoke.ts`) | ✓ | ✓ |
| `tests/` | Unit tests mirroring `src/`, `tests/e2e/`, `tests/fixtures/` | ✓ (temp dirs) | — |
| `docs/` | PRD, task files, workflows, evals | — | — |

## Dependency Rules
- `commands/` → anything. Nothing imports from `commands/`.
- `ui/` → `types`, `errors`, `compare-text`, `registry` types, `detect` result types. `ui/` never touches disk.
- `plan/` and `targets/` → `types`, `registry` types, `plan/` helpers, `compare-text`, `owned-paths`. **Never** `detect/`, `io/`, `ui/`, `node:fs`, or `process`.
- `targets/*` adapters are independent of each other; shared helpers go in `plan/`, except `targets/frontmatter.ts`, which adapters may import and which imports no adapter.
- `io/` → `types`, `errors`, `owned-paths`, `compare-text`, `cli-compat`, `ui/prompter` (interface only, for conflict questions).
- `detect/` → `types`, `errors`, `registry` (for `detect.files` candidates and `suggestFragments`).
- Pure modules receive time, randomness, and environment as parameters.

## Data Flow Types
- `detect/` produces a `DetectionResult` (greenfield, or a profile draft + notices).
- `ui/` (or `--yes` defaults) turns it into a `Selection`.
- `registry/resolve.ts` turns a `Selection` into ordered fragments + workflows + notices.
- `plan/` turns a `ProjectProfile` + fragments into `FileOp[]`.
- `io/` turns `FileOp[]` + manifest + disk state into `Change[]`, then applies them.

## Where New Things Go
- New agent output format → new file in `src/targets/`, registered in `plan/build-plan.ts`.
- New detection signal → new file in `src/detect/`, wired in `detect/index.ts`.
- New rule or workflow → a Markdown file in `registry/` (no code change).
- New command → `src/commands/<name>.ts`, registered in `src/main.ts`.

<!-- agentinit:begin id=architecture -->
Describes the folders that exist today and the conventions for new code. Existing files stay where they are.

## Layout

| Folder | Responsibility |
| :--- | :--- |
| `src/commands` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |
| `src/detect` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |
| `src/doctor` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |
| `src/io` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |
| `src/plan` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |
| `src/registry` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |
| `src/targets` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |
| `src/ui` | Owns one concern (pipeline stage, route module, or capability). Name the folder after that concern. What belongs here and which concerns may import it are declared in ARCHITECTURE.md. |

## Conventions for new code

- **ALWAYS** add a new concern as `src/<concern>/`, named for that concern.
- **ALWAYS** put types and contracts shared by more than one concern at the `src/` root.
- **ALWAYS** follow the dependency directions declared for concerns in `ARCHITECTURE.md`.
- **NEVER** introduce an import cycle between concern folders.
- **NEVER** reach into another concern's internals when that concern exposes a public entry file.
- **PREFER** importing only what `ARCHITECTURE.md` allows for the importing concern.
<!-- agentinit:end id=architecture -->

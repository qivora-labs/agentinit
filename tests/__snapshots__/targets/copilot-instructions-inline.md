Copied from `AGENTS.md`. Scoped rules stay in `.github/instructions/`.

## Contents

- [Project commands](#project-commands)
- [Project conventions](#project-conventions)
- [Architecture](#architecture)
- [TypeScript strict](#typescript-strict)

## Project commands

- `pnpm lint`
- `pnpm test`

## Project conventions

- **PREFER** the `@/*` alias over relative imports across folders.
- **ALWAYS** put tests next to the file they test (`*.test.ts`).
- **ALWAYS** run `pnpm lint` (ESLint) and format with Prettier before finishing.

## Architecture

Controllers call services, and services call the data layer.

See [ARCHITECTURE.md](../ARCHITECTURE.md) for the folder map and conventions for new code.

## TypeScript strict

ALWAYS_RULE

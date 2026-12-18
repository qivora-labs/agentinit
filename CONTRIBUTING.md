# Contributing

Thanks for helping. Most contributions are **registry fragments** — one Markdown file, no CLI code required.

## Dev setup

```bash
git clone https://github.com/qivora-labs/agentinit.git
cd agentinit
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

| Command | Purpose |
| :--- | :--- |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest (once) |
| `pnpm build` | Build `dist/cli.js` |
| `pnpm check:package` | publint |
| `pnpm registry:check` | Validate every fragment in `registry/` |
| `node dist/cli.js --help` | Exercise the built CLI |
| `node dist/cli.js init --yes --cwd tests/fixtures/js-only` | Try init on a JavaScript fixture (also `next15-src-js`, `vite-react-js`, `express-cjs`, `mixed-allowjs`) |

Node: `^22.18.0 || ^24.11.0 || >=26.0.0`. Package manager: pnpm (see `packageManager` in `package.json`). Fixtures under `tests/fixtures/` cover TypeScript and JavaScript projects.

Hand-written agent docs for this repo: [`AGENTS.md`](AGENTS.md) and [`ARCHITECTURE.md`](ARCHITECTURE.md). Product requirements: [`docs/PRD.md`](docs/PRD.md).

## Add a fragment in 5 minutes

1. **Copy the template** — [`docs/fragment-template.md`](docs/fragment-template.md) → `registry/<category>/<id>.md`  
   Categories: `architectures`, `languages`, `frameworks`, `libraries`, `workflows`. File name must equal `id`.
2. **Fill frontmatter** — stable `id`, `name`, `category`, `version`, `order`, `description`, `scope` (rules), `globs` if `glob`/`auto`, `detect` / `appliesTo` when useful, `sources`, and today's `verifiedAt` (`YYYY-MM-DD`).
3. **Write the body** using the 3-part formula (rules) or the workflow sections below.
4. **Check** — `pnpm registry:check`
5. **Open a PR** — one fragment (or a small related set) per PR. `registry/` changes need CODEOWNERS review.

Team fragments in a user's `.agentinit/fragments/` use the same registry schema and content checks as bundled fragments (with optional `sources` / `verifiedAt`). When contributing to `registry/`, the rules below still apply in full.

### Team fragment vs. upstream

Keep a rule as a **team fragment** when it is specific to one product, company, or private stack (internal APIs, house style, proprietary libraries). Put it under `.agentinit/fragments/<id>.md` and commit it with the repo; you can override a bundled id the same way.

**Propose it upstream** (a PR into `registry/`) when other projects would benefit: a public library or framework, version-specific guidance with official sources, and directives that do not encode private domain knowledge. Upstream fragments need `sources`, `verifiedAt`, and CODEOWNERS review. Prefer a new id over renaming a published one; use a team override locally until the upstream fragment ships.

### Rules for fragments (PRD §10)

1. **No CLI code required** — a library or framework is one `.md` under `registry/` with valid frontmatter.
2. **Token budget** — each **rendered** language variant stays under **120 lines** (~800 tokens). Dual Contract fences are budgeted per variant. Workflows ≤ 60 lines.
3. **Actionable directives only** — imperative verbs (`ALWAYS`, `NEVER`, `PREFER`, `FORBID`, `DEFAULT`); no textbook explanations.
4. **Version-aware and sourced** — set `appliesTo` when guidance depends on a major version; cite official docs in `sources`; set `verifiedAt`.
5. **Portable globs** — no brace patterns (`{ts,tsx}`) and no commas; one glob per extension; use `{{src}}` for the source root.
6. **Dual examples** — non-language rule fragments include TypeScript and JavaScript Contract fences (info strings `ts` / `tsx` and `js` / `jsx`), or an explicit `<!-- agentinit:typescript-only -->` marker. Use `{{ext}}` / `{{jsxExt}}` in prose file names. Bump fragment `version` (minor) when adding a JavaScript example.
7. **Safety** — never instruct agents to run network commands, install packages, read secrets, or disable safeguards.
8. **Stable ids** — published `id`s are never renamed; deprecate and replace instead.
9. **Freshness** — fragments with `verifiedAt` older than 6 months are flagged in CI; re-verify or deprecate.

### 3-part formula (rule fragments)

1. **Boundary** — where the code lives and how modules interact.
2. **Directives** — imperative constraints (`ALWAYS` / `NEVER` / `PREFER` / `FORBID` / `DEFAULT`). TypeScript-only directives end with `<!-- agentinit:typescript-only -->`.
3. **Contract** — Good vs. Anti-Pattern fenced blocks for TypeScript and JavaScript in the same section (or a TypeScript-only marker until the JS example exists).

Architecture fragments also need `## Summary` (≤ 10 lines, copied into `AGENTS.md`) and `## Map` (for `ARCHITECTURE.md`). Workflows use `## Purpose`, `## Input`, `## Steps`, `## Output`, `## Guardrails`.

Placeholders in bodies and globs: `{{src}}`, `{{pm}}`, `{{scripts.<name>}}`, `{{ext}}`, `{{jsxExt}}`. Never hard-code `npm`.

## Commit convention

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional scope>): <subject>
```

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`
- Subject: imperative mood, lowercase, no trailing period
- **Never** add `Co-authored-by:` trailers or AI/tool attribution lines

Examples: `feat(registry): add jotai fragment`, `docs: clarify doctor exit codes`.

## Task workflow

Product work is split into tasks under [`docs/tasks/`](docs/tasks/README.md). One task → one branch (`task/T05-registry-loader`) → one PR. Agents (and humans) follow [`docs/workflows/implement-task.md`](docs/workflows/implement-task.md).

Before finishing CLI work: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

## Compatibility

Public contracts after `0.1.0`:

1. **Fragment ids** — published registry `id`s never change. Deprecate and replace with a new id instead of renaming.
2. **Manifest** — changes in `0.x` are additive and optional only. From `0.1.1`, readers ignore unknown keys at the top level, in `selections`, and in file entries, and rewrites preserve them. Do not remove or reinterpret known keys without a migration story. A new value in a closed field (`language`, `agents`, `mode`) needs a minor release; from `0.1.2`, older readers that cannot parse the file answer with the upgrade message when `cliVersion` is newer.
3. **`--json` shapes and exit codes** — these are public. Breaking changes need a minor release (pre-1.0) and a `BREAKING CHANGE` note in the changeset. From `0.2.0`, `doctor --json` issue `kind` may be `language-changed`; from `0.3.0`, it may also be `team-fragment-invalid` or `fragment-update` (consumers that exhaust kinds must handle the new values). From `0.3.0`, `severity` for `missing` and for leftover-workflow `stale` issues can be `warning` when CLI versions differ.

See also the short pointer in [`AGENTS.md`](AGENTS.md) and PRD §6.2 / §9.

## Report a problem

Use the [issue chooser](https://github.com/qivora-labs/agentinit/issues/new/choose) for bugs, wrong rules, missing coverage, and data loss. Details are in the README [Report a problem](README.md#report-a-problem) section.

## Support

Code contributions (especially registry fragments) are the most useful help. Financial support goes through [GitHub Sponsors](https://github.com/sponsors/qivora-labs).

## Security

See [SECURITY.md](SECURITY.md) for private vulnerability reports.

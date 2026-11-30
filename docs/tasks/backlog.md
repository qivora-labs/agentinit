# Post-Launch Backlog

Plans after the current active task set, grouped by the release they are planned for. Items that are not yet task files stay here:

- The release order below is approved and matches PRD §7. The details inside each item are proposals until its task file is written, and most need a PRD change that the item names.
- User issues should set the order inside a release. Task files written too early go stale.

Item ids (`P1.4a`, `P2.5`, `J1`) are stable, because task files refer to them. They do not encode the release: the `P2` items ship in v0.3 and the `P3` items in v0.4 and later.

Active 0.3 tasks are in [`README.md`](README.md). Completed tasks for 0.1.x and 0.2 are in [`completed.md`](completed.md).

## Release order

Decided by the owner on 2026-11-12. It replaces the earlier order (v0.2 lifecycle, v0.3 breadth, v0.4+ JavaScript and other ecosystems). Additions to 0.2 were approved on 2026-11-13.

| Release | Theme | Items |
| :--- | :--- | :--- |
| 0.1.2 | Fixes for projects that are already supported | T55–T58 (were P1.4a, P1.4b, P1.8, P1.6) |
| 0.2 | JavaScript projects and older stacks | T59–T76 (were J1–J6, P1.1, plus language-change, module-system, and version-aware `unselected`) |
| 0.3 | Lifecycle and customization | T77–T93 (were P2.1–P2.6, plus version-aware `missing`) |
| 0.4 | Breadth and proof | P3.1–P3.4 |
| 0.5+ | Frameworks beyond JavaScript and TypeScript | P3.5 |
| Unscheduled | Low impact, or blocked on a third party | P1.5, P1.7 |

Decisions behind this order:

- **JavaScript moves from v0.4+ to v0.2.** The tool should be useful for real JavaScript and TypeScript projects before it gains lifecycle commands or frameworks in other languages.
- **One set of fragments for both languages.** JavaScript support reuses the existing fragments: globs follow the project's language (J2) and each fragment carries a JavaScript example beside the TypeScript one (J3). There are no `express-js`-style fragment ids.
- **Older majors ship with JavaScript** (P1.1). Jest and Tailwind v3 stay in coverage expansion (P3.2).
- **Beyond JavaScript and TypeScript, support is per framework, not per language.** Frameworks in Python, PHP, Java, Go, and Dart come in v0.5 or later, ordered by demand (P3.5).

## Promoting an item to a task file

1. Confirm the decisions it depends on are recorded (task **Notes** and PRD).
2. Get owner approval for any PRD change the item needs. Update the PRD in the same PR as the task, or before it.
3. Write `docs/tasks/T<next>-<slug>.md` with the template in `docs/tasks/README.md`. Split anything larger than **L**.
4. Add it to the index, the dependency graph, and the waves in `docs/tasks/README.md`, then delete or strike the item here.

Each item lists: **Problem**, **Proposal**, **Open decisions**, **Depends on**, **Size** (rough), **PRD**.

---

## v0.1.2 — Fixes for supported projects

Patch release. These fix wrong or unhelpful behavior for TypeScript projects that v0.1 already accepts.

All four items are task files now (milestone M10 in [`completed.md`](completed.md)):

- ~~P1.4a Wrong package versions inside a workspace package~~ — [T55](T55-workspace-package-detection.md). The task also covers the wrong package manager in generated commands, found while writing it.
- ~~P1.4b `yarn.lock` and `bun.lock` versions~~ — [T56](T56-yarn-and-bun-lockfiles.md).
- ~~P1.8 Version guard before manifest value checks~~ — [T57](T57-newer-manifest-guard.md).
- ~~P1.6 Feedback loop without telemetry~~ — [T58](T58-issue-templates.md).

---

## v0.2 — JavaScript projects and older stacks

Minor release, shipped as `0.2.0`. Task files are milestones M11–M13 in [`completed.md`](completed.md). Work lands on `release/0.2` (see Owner operations).

Owner decisions on 2026-11-13: two JavaScript language ids (`javascript` and a JSDoc sibling, proposed `javascript-jsdoc`); plus three additions beyond J1–J6 / P1.1 (language-change check, module-system line, version-aware `unselected`).

- ~~J1 Language detection replaces the TypeScript gate~~ — [T60](T60-language-detection.md).
- ~~J2 Language-aware globs~~ — [T61](T61-language-aware-globs.md).
- ~~J3 JavaScript examples in every rule fragment~~ — [T62](T62-per-language-examples.md) (mechanism), [T63](T63-js-examples-architectures.md)–[T66](T66-js-examples-libraries-forms-testing.md) (content).
- ~~J4 `javascript` language fragment~~ — [T59](T59-javascript-language-fragments.md) (two ids, including JSDoc).
- ~~J5 Wizard, summary, docs, and fixtures~~ — [T67](T67-wizard-summary-js.md), [T70](T70-js-fixtures-docs.md).
- ~~J6 Effectiveness eval on a JavaScript fixture~~ — [T75](T75-js-effectiveness-eval.md).
- ~~P1.1 Older majors for libraries and React + Vite~~ — [T72](T72-react18-vite5.md), [T73](T73-zustand-4.md), [T74](T74-vitest-2.md); [T71](T71-doctor-version-aware-unselected.md) first so new coverage does not fail unpinned CI.
- Language change check (new, 2026-11-13) — [T68](T68-language-change-check.md).
- ~~Module system in JavaScript rules~~ (new, 2026-11-13; slice of P2.4) — [T69](T69-module-system-js-rules.md).
- 0.2 release gate — [T76](T76-release-gate-0-2.md).

Zod 3, Jest, and Tailwind v3 stay out of 0.2.0 (Jest and Tailwind v3 remain in P3.2). New fragments are additive, so they can ship in a 0.2.x release.

---

## v0.3 — Lifecycle and customization

Minor release. Task files are milestones M14–M19 in [`README.md`](README.md). Work lands on `release/0.3` (see Owner operations).

Owner decisions on 2026-11-30: all six items ship in 0.3 (P2.4 and P2.5 join the PRD's v0.3 list); a team fragment with the same id as a bundled one replaces it; `add` of a fragment outside its `appliesTo` range exits `1` unless `--force`; `doctor` for CI ships GitHub annotations, `--strict`, and a fragment-update warning, with no SARIF and no separate GitHub Action. Remaining open decisions are in each task's **Decisions (owner, before starting)** section.

- ~~P2.1 `add`, `remove <id>`, `update`~~ — [T77](T77-sync-core.md) (shared core), [T78](T78-update-command.md), [T79](T79-add-command.md), [T80](T80-remove-ids.md).
- ~~P2.2 Team fragments and overrides~~ — [T81](T81-team-fragments-load.md), [T82](T82-team-fragments-commands.md).
- ~~P2.3 `/agentinit-customize` workflow~~ — [T83](T83-project-domain-block.md) (user-owned block), [T85](T85-customize-workflow.md) (content).
- Version-aware `missing` for new outputs (new, 2026-11-30) — [T84](T84-doctor-version-aware-missing.md). Without it, the new workflow files would fail every unpinned `doctor` run.
- ~~P2.4 Project conventions from static analysis~~ — [T86](T86-detect-conventions.md), [T87](T87-render-conventions.md).
- ~~P2.5 `doctor` for CI~~ — [T88](T88-doctor-github-format-strict.md), [T89](T89-doctor-fragment-update.md). SARIF and a GitHub Action stay unscheduled until users ask.
- ~~P2.6 Copilot inline mode~~ — [T90](T90-copilot-inline.md).
- 0.3 fixtures, eval, and release gate — [T91](T91-lifecycle-fixtures-docs.md), [T92](T92-effectiveness-eval-0-3.md), [T93](T93-release-gate-0-3.md).

---

## v0.4 — Breadth and proof

### P3.1 Monorepo support
- **Problem:** monorepo roots exit `1` (PRD §3.3). Most teams with several packages use pnpm, npm, or Turborepo workspaces.
- **Proposal:** as in PRD §7 v0.4: per-package globs or nested `AGENTS.md` files, plus a `{{pkg}}` placeholder. One manifest at the root with per-package selections.
- **Open decisions:** nested `AGENTS.md` vs. root-only output with package-prefixed globs (how each agent loads nested files differs and needs verifying per agent).
- **Depends on:** T55. **Size:** L (split: detection, plan, targets, doctor). **PRD:** §3.3, §7.

### P3.2 Coverage expansion, by popularity
- **Problem:** five frameworks and seven libraries cover a narrow slice of JavaScript and TypeScript projects.
- **Proposal:** rank by npm download share and issue demand, then add fragments in this order (adjust once real data exists):
  - Testing: Jest.
  - Tooling: ESLint / Biome / Prettier conventions.
  - Data and APIs: Prisma, Drizzle, tRPC.
  - Frameworks: React Router v7 (framework mode), NestJS, Hono, Astro, Vue / Nuxt, SvelteKit, Expo / React Native.
  - Others: Storybook, MSW, Tailwind v3, and a `node-library` fragment for CLIs and libraries.
- **Open decisions:** the maintainer budget per fragment (PRD §12); whether community fragments need the effectiveness gate.
- **Depends on:** T42 policy, J3. **Size:** one task per fragment (M each). **PRD:** §4.2, §7.
- React Native is listed here and not in P3.5: it is a `package.json` project, so it needs no new detection.

### P3.3 More targets
- **Problem:** only four agents get native files.
- **Proposal:** Gemini CLI (PRD §7 v0.4), then by demand: Zed, Cline / Roo, Kiro, JetBrains Junie. For agents that already read root `AGENTS.md`, document support instead of adding an adapter.
- **Open decisions:** the per-agent format and minimum versions, verified against official docs at task time (`docs/compatibility.md`, T48).
- **Depends on:** T41 (owned paths per target). **Size:** S–M per target. **PRD:** §4.3, §5.2–5.4.

### P3.4 Automated rule-effectiveness harness
- **Problem:** the v0.1 eval ran one run per cell with stand-in models, and its checklist mostly measured a rule the tool itself adds (`docs/evals/results-v0.1.md`). It supports a go/no-go decision, not a public claim.
- **Proposal:**
  - Run each cell 3–5 times on real agent CLIs.
  - Use checklists written before the rules change, with items not tied to a single directive.
  - Report the median and spread.
  - Publish the method and raw results.
  PRD §7 plans automation for v0.5+; consider pulling it into v0.4.
- **Depends on:** —. **Size:** L. **PRD:** §8.3, §7.

---

## v0.5+ — Frameworks beyond JavaScript and TypeScript

### P3.5 Frameworks in Python, PHP, Java, Go, and Dart
- **Problem:** developers in these languages mostly work inside a framework, and the framework's conventions are what an agent gets wrong. Detection and the profile are built on `package.json` (`packages`, `packageManager`, `scripts`), so no framework outside npm can be detected.
- **Proposal:** the unit of support is the framework, not the language (owner, 2026-11-12). Each one is a framework fragment, the same as Next.js or Express today, for example Django or FastAPI, Laravel, Spring Boot, Gin, and Flutter. Add one framework at a time, ordered by demand (issues labelled `coverage`). General language support is not a goal: a project in one of these languages without a supported framework is not targeted. Before the first framework, run a design task for how detection and the profile generalize beyond `package.json` (`pyproject.toml`, `composer.json`, `pom.xml` or `build.gradle`, `go.mod`, `pubspec.yaml`). Opt-in remote registries pinned to a commit stay here, as in PRD §7.
- **Decided (owner, 2026-11-12):**
  - **The language fragment is optional.** The language stays a detected fact in the profile and the manifest (`python`, `php`), because globs and examples need it. A fragment under `registry/languages/` is included when one exists and is not required, so no always-on language rules are written for these projects by default. A language-level rule that a framework depends on goes in that framework's fragment.
  - **No supported framework exits `1`.** The message names the project file that was found and the frameworks supported for that language, and links to the `coverage` issue template (T58). Base rules as in PRD §3.6 are not generated: without a language or framework fragment they would be only an architecture guess tuned to JavaScript folder names plus the workflows. Moving to exit `0` later is a minor-release change.
- **Open decisions:**
  - Which frameworks come first. The names above are examples, not commitments.
  - Who reviews rule content for each framework (PRD §12).
- **Depends on:** P3.2 data. **Size:** L for the detection design, then L for the first framework in each language and M for each further one. **PRD:** §7.

---

## Unscheduled

### P1.5 Terminal polish
- **Problem:** the 10-line wordmark prints on every `init` re-run. The TTY `doctor` output has a blank line without the frame rail after the header.
- **Proposal:** full wordmark on the first run (no manifest), compact header on re-runs. Fix the rail gap.
- **Open decisions:** this reverses the M7 decision "init always shows the full wordmark" (`docs/tasks/README.md`), so it needs owner sign-off.
- **Depends on:** —. **Size:** S. **PRD:** §3.1.

### P1.7 Windsurf workflows move to skills
- **Problem:** T48 found that Windsurf (now Devin Desktop) 3.6.22 says workflows are being deprecated in favor of skills. The Windsurf target writes `.windsurf/workflows/<id>.md`.
- **Proposal:** once the deprecation lands in official docs, write Windsurf workflows as skills, the same way T51 handles Cursor. Keep the old paths owned so re-runs clean them up.
- **Open decisions:** the skills folder and format, and whether Windsurf also loads `.claude/skills/` (which would cause the same duplicates T51 fixes for Cursor).
- **Depends on:** T51 (same pattern). **Size:** M. **PRD:** §5.2, §5.4.

---

## Promoted to task files

- ~~P1.2 Low-severity safety hardening~~ — [T53](T53-safety-hardening.md).
- ~~P1.3 Duplicate H1 when adopting an existing file~~ — [T54](T54-adopt-duplicate-h1.md).
- ~~J1–J6, P1.1, and 2026-11-13 0.2 additions~~ — [T59](T59-javascript-language-fragments.md)–[T76](T76-release-gate-0-2.md) (see the v0.2 section above).
- ~~P2.1–P2.6 and the 2026-11-30 0.3 addition~~ — [T77](T77-sync-core.md)–[T93](T93-release-gate-0-3.md) (see the v0.3 section above).

## Owner operations (not tasks)

Repository and account settings an agent can't change. Tick them off here.
- [x] Remove the stray `0.0.0-stage` version: `npm unpublish @agentinit/cli@0.0.0-stage` within 72 hours of publishing it, otherwise `npm deprecate`.
- [x] Branch protection on `main`: require the CI checks and pull requests (no required approvals while solo).
- [x] After the first OIDC publish of `0.1.1`, delete the leftover `NPM_TOKEN` repository secret (`release.yml` already uses Trusted Publishing).
- [x] Record whether the rule-effectiveness eval was re-run after T45 for tasks T1, T3, and T4 (`docs/evals/results-v0.1.md`).
- [x] Create the `data-loss`, `wrong-rule`, and `coverage` labels (T58 adds the templates).
- [x] After the 0.2 planning PR merges to `main`, create `release/0.2` from `main` and protect it the same way as `main` (required CI checks; PRs required). 0.2 task PRs target that branch.
- [ ] After the 0.3 planning PR merges to `main`, create `release/0.3` from `main` and protect it the same way. 0.3 task PRs target that branch. Delete `release/0.2` once nothing targets it.

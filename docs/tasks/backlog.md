# Post-Launch Backlog

Plans after the current active task set, grouped by the release they are planned for. Items that are not yet task files stay here:

- The release order below is approved and matches PRD §7. The details inside each item are proposals until its task file is written, and most need a PRD change that the item names.
- User issues should set the order inside a release. Task files written too early go stale.

Item ids (`P1.4a`, `P2.5`, `J1`) are stable, because task files refer to them. They do not encode the release: the `P2` items shipped in v0.3 and the `P3` items ship in v0.4, v0.5, and later.

Active 0.4 and 0.5 tasks are in [`README.md`](README.md). Completed tasks for 0.1.x through 0.3 are in [`completed.md`](completed.md).

## Release order

Decided by the owner on 2026-11-12. It replaces the earlier order (v0.2 lifecycle, v0.3 breadth, v0.4+ JavaScript and other ecosystems). Additions to 0.2 were approved on 2026-11-13.

| Release | Theme | Items |
| :--- | :--- | :--- |
| 0.1.2 | Fixes for projects that are already supported | T55–T58 (were P1.4a, P1.4b, P1.8, P1.6) |
| 0.2 | JavaScript projects and older stacks | T59–T76 (were J1–J6, P1.1, plus language-change, module-system, and version-aware `unselected`) |
| 0.3 | Lifecycle and customization | T77–T95 (were P2.1–P2.6, plus version-aware `missing`; T94–T95 added 2026-12-16 as 0.3 release blockers) |
| 0.4 | Coverage and Antigravity | T104–T123 (were the selected part of P3.2, and P3.3 for Antigravity only) |
| 0.5 | Monorepos | T96–T103, T124, T125 (were P3.1) |
| 0.6+ | Frameworks beyond JavaScript and TypeScript | P3.5 |
| By demand | Remaining JavaScript and TypeScript coverage | P3.2 (rest) |
| Unscheduled | Low impact, or blocked on a third party | P1.5, P3.6 |

Decisions behind this order:

- **JavaScript moves from v0.4+ to v0.2.** The tool should be useful for real JavaScript and TypeScript projects before it gains lifecycle commands or frameworks in other languages.
- **One set of fragments for both languages.** JavaScript support reuses the existing fragments: globs follow the project's language (J2) and each fragment carries a JavaScript example beside the TypeScript one (J3). There are no `express-js`-style fragment ids.
- **Older majors ship with JavaScript** (P1.1). Jest and Tailwind v3 stay in coverage expansion (P3.2).
- **Beyond JavaScript and TypeScript, support is per framework, not per language.** Frameworks in Python, PHP, Java, Go, and Dart come in v0.6 or later, ordered by demand (P3.5).

Owner decisions on 2026-12-22 for 0.4 and 0.5:

- **Scope:** P3.1 (monorepos), a selection from P3.2 (coverage), and P3.3 narrowed to Antigravity. Other targets (Zed, Cline / Roo, Kiro, JetBrains Junie) are dropped.
- **Two releases, not one:** coverage and Antigravity ship as 0.4; monorepo support ships as 0.5, after `0.4.0` is published. The content work is low risk and helps every single-package project, so it should not wait for the largest feature. Frameworks beyond JavaScript and TypeScript move to 0.6+.
- **No automated rule-effectiveness harness** (2026-12-21). The manual effectiveness check in PRD §8.3 stays a release gate.
- **Optional folder scaffolding**, listed in PRD §7 v0.4 since v0.1, is not in 0.4. It moves to Unscheduled as P3.6.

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

Minor release, shipped as `0.3.0`. Task files are milestones M14–M19 in [`completed.md`](completed.md). Work lands on `release/0.3` (see Owner operations).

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

## v0.4 — Coverage and Antigravity

Minor release. Task files are milestones M21–M24 in [`README.md`](README.md). Work lands on `release/0.4` (see Owner operations).

- ~~P3.2 Coverage expansion (selected part)~~ — libraries [T106](T106-jest.md)–[T113](T113-trpc.md) (Jest, Tailwind CSS v3, Zod, Vite, Prisma, Drizzle, Redux Toolkit, tRPC); frameworks [T114](T114-component-file-frameworks.md)–[T120](T120-astro.md) (component-file support, NestJS, Hono, Vue.js, Angular, Svelte & SvelteKit, Astro). The rest stays below.
- ~~P3.3 More targets (Antigravity only)~~ — [T104](T104-target-antigravity.md), [T105](T105-antigravity-skills.md).
- 0.4 fixtures, eval, and release gate — [T121](T121-fixtures-docs-0-4.md), [T122](T122-effectiveness-eval-0-4.md), [T123](T123-release-gate-0-4.md).

---

## v0.5 — Monorepos

Minor release. Task files are milestones M20 and M25 in [`README.md`](README.md). Work lands on `release/0.5`, cut from `main` after `0.4.0` is published (see Owner operations).

- ~~P3.1 Monorepo support~~ — [T96](T96-workspace-packages.md)–[T103](T103-monorepo-fixtures-docs.md). Owner (2026-12-22): nested core + root rules.
- 0.5 eval and release gate — [T124](T124-effectiveness-eval-0-5.md), [T125](T125-release-gate-0-5.md).

---

## By demand — remaining JavaScript and TypeScript coverage

### P3.2 Coverage expansion (rest)
- **Problem:** after 0.4, common stacks still without rules include Nuxt, Expo / React Native, React Router v7 (framework mode), MSW, Storybook, Pinia, and CLIs or libraries with no framework.
- **Proposal:** one task per fragment (M each), ordered by issues labelled `coverage` and npm data at planning time:
  - Frameworks: Nuxt, React Router v7 (framework mode), Expo / React Native.
  - Libraries: MSW, Storybook, Pinia.
  - A `node-library` fragment for CLIs and libraries (needs a detection signal such as `bin` or `exports` in `package.json`).
  - Lint and format conventions are already covered by Project conventions (T86, T87); a separate fragment is only worth it if users ask.
- **Open decisions:** the maintainer budget per fragment (PRD §12); whether community fragments need the effectiveness gate.
- **Depends on:** T114 for Nuxt; T109 (`skipWith`) where a framework overlaps `react-vite` or `vite`. **Size:** M per fragment. **PRD:** §4.2, §9.
- React Native is listed here and not in P3.5: it is a `package.json` project, so it needs no new detection.

---

## v0.6+ — Frameworks beyond JavaScript and TypeScript

### P3.5 Frameworks in Python, PHP, Java, Go, and Dart
- **Problem:** developers in these languages mostly work inside a framework, and the framework's conventions are what an agent gets wrong. Detection and the profile are built on `package.json` (`packages`, `packageManager`, `scripts`), so no framework outside npm can be detected.
- **Proposal:** the unit of support is the framework, not the language (owner, 2026-11-12). Each one is a framework fragment, the same as Next.js or Express today, for example Django or FastAPI, Laravel, Spring Boot, Gin, and Flutter. Add one framework at a time, ordered by demand (issues labelled `coverage`). General language support is not a goal: a project in one of these languages without a supported framework is not targeted. Before the first framework, run a design task for how detection and the profile generalize beyond `package.json` (`pyproject.toml`, `composer.json`, `pom.xml` or `build.gradle`, `go.mod`, `pubspec.yaml`). Opt-in remote registries pinned to a commit stay here, as in PRD §7.
- **Decided (owner, 2026-11-12):**
  - **The language fragment is optional.** The language stays a detected fact in the profile and the manifest (`python`, `php`), because globs and examples need it. A fragment under `registry/languages/` is included when one exists and is not required, so no always-on language rules are written for these projects by default. A language-level rule that a framework depends on goes in that framework's fragment.
  - **No supported framework exits `1`.** The message names the project file that was found and the frameworks supported for that language, and links to the `coverage` issue template (T58). Base rules as in PRD §3.6 are not generated: without a language or framework fragment they would be only an architecture guess tuned to JavaScript folder names plus the workflows. Moving to exit `0` later is a minor-release change.
- **Open decisions:**
  - Which frameworks come first. The names above are examples, not commitments.
  - Who reviews rule content for each framework (PRD §12).
- **Depends on:** coverage-request data (issues labelled `coverage`). **Size:** L for the detection design, then L for the first framework in each language and M for each further one. **PRD:** §7.

---

## Unscheduled

### P1.5 Terminal polish
- **Problem:** the 10-line wordmark prints on every `init` re-run. The TTY `doctor` output has a blank line without the frame rail after the header.
- **Proposal:** full wordmark on the first run (no manifest), compact header on re-runs. Fix the rail gap.
- **Open decisions:** this reverses the M7 decision "init always shows the full wordmark" (`docs/tasks/README.md`), so it needs owner sign-off.
- **Depends on:** —. **Size:** S. **PRD:** §3.1.

### P3.6 Opt-in folder scaffolding
- **Problem:** greenfield users must create the folders the chosen architecture describes by hand. PRD §7 listed opt-in scaffolding for v0.4 since v0.1; the owner left it out of 0.4 (2026-12-22).
- **Proposal:** an opt-in step (greenfield only, or a flag) that creates empty folders from the architecture's `## Map`, never moving or touching existing files.
- **Open decisions:** whether it is worth a flag at all, given framework generators already create folders; how it interacts with PRD §1.6 non-goals.
- **Depends on:** —. **Size:** M. **PRD:** §3.2, §7.

---

## Promoted to task files

- ~~P1.2 Low-severity safety hardening~~ — [T53](T53-safety-hardening.md).
- ~~P1.3 Duplicate H1 when adopting an existing file~~ — [T54](T54-adopt-duplicate-h1.md).
- ~~J1–J6, P1.1, and 2026-11-13 0.2 additions~~ — [T59](T59-javascript-language-fragments.md)–[T76](T76-release-gate-0-2.md) (see the v0.2 section above).
- ~~P2.1–P2.6 and the 2026-11-30 0.3 addition~~ — [T77](T77-sync-core.md)–[T93](T93-release-gate-0-3.md) (see the v0.3 section above).
- ~~P1.7 Windsurf workflows move to skills~~ — [T94](T94-windsurf-workflow-skills.md). Owner (2026-12-16): 0.3 release blocker after T93 compatibility re-verify.
- ~~Copilot workflows move to skills~~ — [T95](T95-copilot-workflow-skills.md). Owner (2026-12-16): 0.3 release blocker; Copilot harness sessions do not load `.github/prompts/*.prompt.md`.
- ~~Selected P3.2, P3.3 (Antigravity)~~ — [T104](T104-target-antigravity.md)–[T123](T123-release-gate-0-4.md) (see the v0.4 section above).
- ~~P3.1 Monorepo support~~ — [T96](T96-workspace-packages.md)–[T103](T103-monorepo-fixtures-docs.md), [T124](T124-effectiveness-eval-0-5.md), [T125](T125-release-gate-0-5.md) (see the v0.5 section above).

## Owner operations (not tasks)

Repository and account settings an agent can't change. Tick them off here.
- [x] Remove the stray `0.0.0-stage` version: `npm unpublish @agentinit/cli@0.0.0-stage` within 72 hours of publishing it, otherwise `npm deprecate`.
- [x] Branch protection on `main`: require the CI checks and pull requests (no required approvals while solo).
- [x] After the first OIDC publish of `0.1.1`, delete the leftover `NPM_TOKEN` repository secret (`release.yml` already uses Trusted Publishing).
- [x] Record whether the rule-effectiveness eval was re-run after T45 for tasks T1, T3, and T4 (`docs/evals/results-v0.1.md`).
- [x] Create the `data-loss`, `wrong-rule`, and `coverage` labels (T58 adds the templates).
- [x] After the 0.2 planning PR merges to `main`, create `release/0.2` from `main` and protect it the same way as `main` (required CI checks; PRs required). 0.2 task PRs target that branch.
- [ ] After the 0.3 planning PR merges to `main`, create `release/0.3` from `main` and protect it the same way. 0.3 task PRs target that branch. Delete `release/0.2` once nothing targets it.
- [ ] After the 0.4 planning PR merges to `main`, create `release/0.4` from `main` and protect it the same way. 0.4 task PRs target that branch. Delete `release/0.3` (shipped as `0.3.0`) and any remaining `release/0.2`.
- [ ] After `0.4.0` is published, create `release/0.5` from `main` and protect it the same way. 0.5 task PRs target that branch. Delete `release/0.4` once nothing targets it.

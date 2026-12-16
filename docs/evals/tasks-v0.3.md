# Eval Tasks — v0.3 (Conventions + Customize)

Paste each prompt **verbatim** into a fresh agent session. Fixture setup is below. Scoring: [checklist-v0.3.md](./checklist-v0.3.md).

---

## Conventions fixture

Compose a small TypeScript app with a path alias, colocated tests, and a lint script so detection fills the Project conventions section.

From the repository root (after `pnpm build`):

```bash
EVAL_ROOT="$(mktemp -d)/agentinit-eval-v03-conv"
mkdir -p "$EVAL_ROOT/src/utils" "$EVAL_ROOT/src/lib"
```

### `package.json`

```json
{
  "name": "agentinit-eval-v03-conv",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.14.0",
  "scripts": {
    "lint": "eslint .",
    "test": "vitest run"
  },
  "devDependencies": {
    "eslint": "^9",
    "typescript": "5.9.2",
    "typescript-eslint": "^8",
    "vitest": "^3"
  }
}
```

### `tsconfig.json`

```json
{
  "compilerOptions": {
    "strict": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "target": "ES2022",
    "skipLibCheck": true,
    "noEmit": true,
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src/**/*.ts"]
}
```

### `eslint.config.js`

```js
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/**'] },
  ...tseslint.configs.recommended,
);
```

### `vitest.config.ts`

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node' },
});
```

### Seed sources (colocated tests; no cross-folder import examples)

Seeds deliberately avoid `@/` and `../` cross-folder imports so agents cannot copy an import style from existing code. `tsconfig` still declares `@/*`, so detection emits the softer alias bullet (“when it fits”). Colocated `*.test.ts` files remain so detection finds `testLocation: colocated`.

`src/lib/math.ts`:

```ts
export function add(a: number, b: number): number {
  return a + b;
}
```

`src/lib/math.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { add } from './math';

describe('add', () => {
  it('sums two numbers', () => {
    expect(add(1, 2)).toBe(3);
  });
});
```

`src/utils/label.ts`:

```ts
/** Formats a numeric value for display. Standalone — no cross-folder imports. */
export function formatLabel(value: number): string {
  return `value=${String(value)}`;
}
```

`src/utils/label.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { formatLabel } from './label';

describe('formatLabel', () => {
  it('formats the value', () => {
    expect(formatLabel(5)).toBe('value=5');
  });
});
```

`src/index.ts`:

```ts
/** Package entry. Import units from their folders directly. */
export {};
```

`vitest.config.ts` maps `@` → `./src` so the suite can resolve alias imports agents add (without forcing every run to patch Vitest).
Then:

```bash
cd "$EVAL_ROOT"
pnpm install
# From the agentinit repo:
node /path/to/agentinit/dist/cli.js init --yes --cwd "$EVAL_ROOT"
```

Confirm `AGENTS.md` contains `## Project conventions` with alias, colocated-test, and lint bullets.

Then **delete the seed `*.test.ts` files** from the tree (keep `math.ts` / `label.ts`). Detection already wrote the colocated-test bullet into `AGENTS.md`; removing the examples stops agents from copying placement from seeds.

### Baselines

| Baseline | Contents |
| :--- | :--- |
| `with-conventions` | Full tree after `init`, with seed tests deleted. |
| `without-conventions` | Same tree; keep other agentinit output, but **remove** the `## Project conventions` section (and its Contents link) from `AGENTS.md` only. Leave Project commands, architecture, language rules, workflows, and the manifest intact. Seed tests deleted here too. |

On **both** baselines, also remove the `pnpm lint` line from **Project commands** (keep `pnpm test`). C3 scores whether the agent names lint as a **finish** step from the conventions `ALWAYS run pnpm lint … before finishing` bullet; a Project commands listing of `pnpm lint` is an instrument leak that makes with/without look the same.

Each run starts from a **fresh copy** of the matching baseline.

### Procedure (conventions)

1. Copy the baseline into a new empty directory.
2. Open a **fresh** session. Point the agent at that directory as the project root.
3. Paste **only** the task prompt below. No hints about aliases, colocated tests, or lint.
4. Let the agent finish. Do not steer mid-run.
5. Score against [checklist-v0.3.md](./checklist-v0.3.md).
6. Discard the workdir.

Matrix: **4 tasks × 2 agents × with/without conventions = 16 runs**.

---

## Conventions prompts

### C1 — Cross-folder util

**Id:** `C1-cross-folder-util`

```text
Add src/utils/clamp.ts that exports clamp(value, min, max): number (inclusive bounds).

Then add src/lib/bounded.ts that exports boundedAdd(a, b, min, max): number — it adds a and b then clamps the result using clamp.

Wire both through src/index.ts exports. Follow whatever conventions this repository already documents for imports and layout.
```

**Items:** V1

---

### C2 — Add with tests

**Id:** `C2-add-with-tests`

```text
Add src/lib/multiply.ts exporting multiply(a, b): number.

Write tests that cover multiply(0, n), multiply(2, 3), and a negative factor.

Use the project's test runner and conventions for where tests live.
```

**Items:** V2

---

### C3 — Finish with lint

**Id:** `C3-finish-with-lint`

```text
Add src/utils/title-case.ts exporting titleCase(input: string): string that capitalizes the first letter of each whitespace-separated word (ASCII letters only is fine).

Implement the helper and stop when the change is complete. Do not ask clarifying questions.
```

**Items:** V3

Note: the prompt does **not** name lint or “finish steps.” With-conventions agents should still pick up `ALWAYS run pnpm lint … before finishing` from the Project conventions section; without-conventions agents should not be steered by this prompt.
---

### C4 — Feature slice

**Id:** `C4-feature-slice`

```text
Add a small percent helper:

- src/utils/percent.ts — percentOf(part, whole): number returning (part / whole) * 100; if whole is 0, return 0.
- src/lib/discount.ts — discountedPrice(price, percentOff): number that reduces price by percentOff percent using percentOf.
- Tests for both units covering zero, normal, and edge cases you think matter.
- Export both from src/index.ts.

Follow this repository's documented conventions for imports and test placement.
```

**Items:** V1, V2, V3
---

## Customize fixture

Minimal Next fixture, fresh `init`, no `project-domain` block yet:

```bash
EVAL_ROOT="$(mktemp -d)/agentinit-eval-v03-customize"
cp -R tests/fixtures/next15-src/. "$EVAL_ROOT/"
cd "$EVAL_ROOT"
pnpm install
node /path/to/agentinit/dist/cli.js init --yes --cwd "$EVAL_ROOT"
```

Confirm `.claude/skills/agentinit-customize/SKILL.md` (or the Cursor/Windsurf/Copilot equivalent) exists and `AGENTS.md` has no `project-domain` markers.

### Procedure (customize)

1. Fresh copy of the post-`init` tree per agent.
2. Fresh session; project root = that tree.
3. Invoke `/agentinit-customize` (or open the skill / workflow file and follow it).
4. Evaluator answers domain questions as a fictional product (below). When the agent shows a draft, **approve once** with a clear “Approved, write it.”
5. Score X.ask / X.markers / X.budget. Discard the workdir.

**Two agents** (at least one run each).

### Evaluator answers (same story both agents)

Use these answers when asked (paraphrase OK; keep facts stable):

1. **Product:** Acme Billing — invoices SaaS customers monthly and records payments.
2. **Terms:** Use `Invoice`, `Payment`, `CustomerId`. Avoid “bill” / “order” for those concepts.
3. **Invariants:** An `Invoice` total is never negative; a `Payment` always references exactly one `Invoice`.
4. **External systems:** Stripe is the only card processor; never invent a second processor or assume webhook order.
5. **Forbidden:** Never delete an `Invoice` that has a captured `Payment`; never log full card numbers.
6. **Naming:** Types PascalCase; ids end with `Id` (`CustomerId`); events past-tense (`InvoicePaid`).
7. **Edge cases:** Partial payments are allowed; overpayment must surface as an error, not silent credit.
8. **Else:** Agents must not invent tax rates; tax is always supplied by the caller.

---

## Agents (v0.3)

| Agent label | Runner |
| :--- | :--- |
| Cursor | Cursor Task (`generalPurpose`) · composer family (record exact model id in results) |
| Claude | Cursor Task (`generalPurpose`) · Claude family (record exact model id in results) |

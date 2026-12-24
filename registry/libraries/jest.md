---
id: jest
name: Jest
category: library
version: 1.0.0
order: 40
description: Behavior assertions, hoisted jest.mock, fake timers, and canonical matchers.
hint: Behavior asserts, hoisted mock, fake timers
scope: glob
globs:
  - "**/*.test.tsx"
  - "**/*.spec.tsx"
  - "*.test.ts"
  - "*.spec.ts"
  - "src/**/*.test.ts"
  - "src/**/*.spec.ts"
  - "app/**/*.test.ts"
  - "app/**/*.spec.ts"
  - "lib/**/*.test.ts"
  - "lib/**/*.spec.ts"
  - "server/**/*.test.ts"
  - "server/**/*.spec.ts"
  - "pages/**/*.test.ts"
  - "pages/**/*.spec.ts"
  - "components/**/*.test.ts"
  - "components/**/*.spec.ts"
  - "test/**/*.test.ts"
  - "test/**/*.spec.ts"
  - "tests/*.test.ts"
  - "tests/unit/**/*.test.ts"
  - "tests/integration/**/*.test.ts"
  - "__tests__/**/*.test.ts"
  - "__tests__/**/*.spec.ts"
  - "**/__tests__/**/*.ts"
  - "**/__tests__/**/*.tsx"
detect:
  packages: ["jest"]
appliesTo:
  jest: ">=29"
conflictsWith: [vitest]
sources:
  - https://jestjs.io/docs/api
  - https://jestjs.io/docs/29.7/api
  - https://jestjs.io/docs/jest-object
  - https://jestjs.io/docs/29.7/jest-object
  - https://jestjs.io/docs/es6-class-mocks
  - https://jestjs.io/docs/timer-mocks
  - https://jestjs.io/docs/29.7/timer-mocks
  - https://jestjs.io/docs/ecmascript-modules
  - https://jestjs.io/docs/29.7/ecmascript-modules
  - https://jestjs.io/docs/snapshot-testing
  - https://jestjs.io/docs/upgrading-to-jest30
verifiedAt: 2026-12-23
---
## Boundary
`describe` groups the tests for one unit. `it` and `test` are the same function. Jest injects `describe`, `it`, `expect`, and `jest` as globals; `@jest/globals` exports the same functions. Its transform hoists `jest.mock` above the imports, except under native ES modules. `jest.useFakeTimers` replaces timers and `Date` until `jest.useRealTimers`. `toMatchSnapshot` stores output in a `__snapshots__` folder next to the test.

## Directives
- **ALWAYS** group one unit's tests in a `describe` named for that unit. **ALWAYS** name `it` or `test` after a result the caller can observe, such as `returns 0 for an empty cart`. **NEVER** name a test after an internal call.
- **ALWAYS** assert an observable result: the returned value, the thrown error, or a callback the caller passed in. **NEVER** assert the order of calls inside the unit.
- **ALWAYS** import `jest` and the test functions from `@jest/globals` when the project's tests already do. **ALWAYS** import `jest` from `@jest/globals` when Jest runs native ES modules, where `jest` is not a global. Otherwise use the injected globals.
- **ALWAYS** call `jest.mock` at the top level of the test file, and only for a module the unit does not own. **NEVER** mock the module under test. **NEVER** read an outer variable in a `jest.mock` factory unless its name starts with `mock`, and then read it only inside a function the factory returns (`() => mockRate`), because the hoisted factory can run before the variable is initialized.
- **ALWAYS** write a test file in the module system the project's tests already use (in JavaScript projects, the language rules name it). **NEVER** edit the Jest config or the test script to switch module systems.
- **ALWAYS** mock with `jest.unstable_mockModule` when Jest runs native ES modules (`--experimental-vm-modules`), then load the unit with `await import()` after the mock; `jest.mock` is not hoisted there.
- **ALWAYS** call `jest.useFakeTimers()` before code that schedules a timer, then advance with `jest.advanceTimersByTime` or `jest.runAllTimers`. **ALWAYS** call `jest.useRealTimers()` before the file moves on.
- **ALWAYS** use the canonical matchers `toHaveBeenCalled`, `toHaveBeenCalledWith`, `toHaveReturned`, and `toThrow`. **NEVER** use the aliases Jest 30 removed, such as `toBeCalled`, `lastCalledWith`, or `toThrowError`.
- **PREFER** `expect(value).toEqual` when the expected value can be written in the test. Use `toMatchSnapshot` only for a large stable structure. **NEVER** accept a snapshot update without reading the diff.
- **ALWAYS** run the suite with `{{scripts.test}}`.

## Contract
```ts
// Import from @jest/globals only when the project's tests already do; otherwise use the injected globals.
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { priceAfter } from "./price-after";

jest.mock("./rates", () => ({
  loadRate: () => 2,
}));

function runLater(callback: () => void, ms: number) {
  setTimeout(callback, ms);
}

describe("priceAfter", () => {
  it("returns the price times the rate", () => {
    expect(priceAfter(10)).toBe(20);
  });
});

describe("runLater", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("runs the callback after one second", () => {
    jest.useFakeTimers();
    const callback = jest.fn();
    runLater(callback, 1000);
    jest.advanceTimersByTime(1000);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

// ✅ Native ES modules (--experimental-vm-modules): mock first, then import the unit
// jest.unstable_mockModule("./rates.js", () => ({ loadRate: () => 2 }));
// const { priceAfter } = await import("./price-after.js");

// ❌ Anti-pattern: a mock of the unit, an outer variable in the factory, and a removed alias
// const rate = 2;
// jest.mock("./price-after", () => ({ priceAfter: () => rate }));
// expect(callback).toBeCalledTimes(1);
```

```js
// CommonJS:
const { priceAfter } = require("./price-after");

jest.mock("./rates", () => ({
  loadRate: () => 2,
}));

function runLater(callback, ms) {
  setTimeout(callback, ms);
}

describe("priceAfter", () => {
  it("returns the price times the rate", () => {
    expect(priceAfter(10)).toBe(20);
  });
});

describe("runLater", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("runs the callback after one second", () => {
    jest.useFakeTimers();
    const callback = jest.fn();
    runLater(callback, 1000);
    jest.advanceTimersByTime(1000);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

// ✅ ES modules (--experimental-vm-modules): import jest, mock first, then import the unit
// import { jest } from "@jest/globals";
// jest.unstable_mockModule("./rates.js", () => ({ loadRate: () => 2 }));
// const { priceAfter } = await import("./price-after.js");

// ❌ Anti-pattern: a mock of the unit, an outer variable in the factory, and a removed alias
// const rate = 2;
// jest.mock("./price-after", () => ({ priceAfter: () => rate }));
// expect(callback).toBeCalledTimes(1);
```

---
"@agentinit/cli": minor
---

Add Jest coverage (`jest`, Jest 29 and 30). Projects with `jest` installed now get scoped test rules for describe/it naming, behavior assertions, hoisted `jest.mock` (and `jest.unstable_mockModule` under native ES modules), fake timers, and the canonical matcher names Jest 30 kept. Rules attach to the same test files as `vitest`, plus any file under `__tests__/`. `jest` and `vitest` can't be selected together by hand, but a project with both installed gets both.

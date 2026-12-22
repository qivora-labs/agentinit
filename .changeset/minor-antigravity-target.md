---
"@agentinit/cli": minor
---

Add Antigravity as a fifth agent (`--agents antigravity`). Scoped rules are written as native Antigravity rule files in `.agents/rules/agentinit-<id>.md` (`trigger: glob` or `trigger: model_decision`); Antigravity reads the root `AGENTS.md` for always-on rules. It is preselected only when `.agents/rules/`, `.agents/workflows/`, or a legacy `.agent/` folder exists, so projects without those folders get the same output as before.

`selections.agents` in the manifest can now hold `antigravity`. An older CLI reading such a manifest asks you to upgrade.

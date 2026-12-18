---
'@agentinit/cli': minor
---

Compile team fragments from `.agentinit/fragments` in `init`, `update`, `add`, `remove`, `list`, and `doctor` (`list --json` adds `source`; `doctor` adds `team-fragment-invalid`). BREAKING CHANGE: `doctor --json` issue kinds gained `team-fragment-invalid` (severity `error`).

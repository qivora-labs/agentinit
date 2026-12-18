---
'@agentinit/cli': minor
---

Warn (instead of error) when `doctor` finds a planned path that is new in a newer CLI and was never recorded in `manifest.files`, so unpinned CI stays green on upgrade. BREAKING CHANGE: `--json` `severity` for `missing` can be `warning` when CLI versions differ.

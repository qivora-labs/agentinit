---
'@agentinit/cli': minor
---

Add a `fragment-update` doctor warning when selected fragment versions differ from the manifest, with fix `npx @agentinit/cli update`. BREAKING CHANGE: `doctor --json` issue kinds gained `fragment-update` (severity `warning`).

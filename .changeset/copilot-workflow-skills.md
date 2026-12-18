---
'@agentinit/cli': minor
---

Copilot workflows and manual fragments move from `.github/prompts/*.prompt.md` to `.github/skills/<id>/SKILL.md`, with `disable-model-invocation: true` so they run only when invoked. Copilot harness sessions do not load prompt files. Re-running `init` or `update` removes leftover `.github/prompts` files (hand-edited ones are backed up first).

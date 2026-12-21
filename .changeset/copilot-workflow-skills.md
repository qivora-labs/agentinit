---
'@agentinit/cli': minor
---

Copilot workflows move from `.github/prompts/<id>.prompt.md` to `.github/skills/<id>/SKILL.md`, and manual fragments to `.github/skills/agentinit-<id>/SKILL.md`, with `disable-model-invocation: true` so they run only when invoked. Copilot harness sessions do not load prompt files. The documented minimum for GitHub Copilot in VS Code rises from 1.104 to 1.109 (agent skills). Re-running `init` or `update` removes leftover `.github/prompts` files (hand-edited ones are backed up first). A 0.2.x CLI cannot read a manifest that records `.github/skills/` paths and asks to upgrade, so bump a pinned `doctor` in CI together with the project. BREAKING CHANGE: `--json` `severity` for `stale` can be `warning` for a leftover `.github/prompts/` file when CLI versions differ.

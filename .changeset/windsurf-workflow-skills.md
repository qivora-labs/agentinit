---
'@agentinit/cli': minor
---

Windsurf workflows move from `.windsurf/workflows/<id>.md` to `.devin/skills/<id>/SKILL.md`, with `disable-model-invocation: true` and `triggers: [user]` so they run only when invoked. When Claude Code is also selected, Windsurf skips its own skill files and uses `.claude/skills/` instead, so each workflow appears once in Devin Local. Claude skills also set `triggers: [user]` so Devin Local does not auto-invoke them. Re-running `init` or `update` removes leftover `.windsurf/workflows` files (hand-edited ones are backed up first).

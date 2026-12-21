---
'@agentinit/cli': minor
---

Windsurf workflows move from `.windsurf/workflows/<id>.md` to `.devin/skills/<id>/SKILL.md`, with `disable-model-invocation: true` and `triggers: [user]` so they run only when invoked. When Claude Code is also selected, Windsurf skips its own skill files and uses `.claude/skills/` instead, so each workflow appears once in Devin Local. Claude skills also set `triggers: [user]` so Devin Local does not auto-invoke them. The documented Windsurf (Devin Desktop) minimum rises from 1.12.25 to 3.9.19 (Devin Local skills; Cascade workflows no longer load). Re-running `init` or `update` removes leftover `.windsurf/workflows` files (hand-edited ones are backed up first). A 0.2.x CLI cannot read a manifest that records `.devin/skills/` paths and asks to upgrade, so bump a pinned `doctor` in CI together with the project. BREAKING CHANGE: `--json` `severity` for `stale` can be `warning` for a leftover `.windsurf/workflows/` file when CLI versions differ.

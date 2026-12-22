---
"@agentinit/cli": minor
---

Antigravity now gets workflows and manual fragments as skills: `.agents/skills/<id>/SKILL.md` (run as `/new-feature`) and `.agents/skills/agentinit-<id>/SKILL.md`. Antigravity has no user-only option for skills, so it may start one on its own; workflow descriptions ask it to run them only on request.

Cursor and Devin Local also read `.agents/skills/`, so when Antigravity is selected the Cursor and Windsurf targets no longer write `.cursor/skills/` or `.devin/skills/`. Existing files there are removed on the next `init` or `update`. With Claude Code and Antigravity both selected, Cursor and Devin Local may still list each workflow twice; see `docs/compatibility.md`.

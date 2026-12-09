---
id: agentinit-customize
name: Customize domain rules
category: workflow
version: 1.0.0
order: 60
description: Interview about the business domain and write short rules into AGENTS.md.
sources:
  - https://agents.md/
verifiedAt: 2026-12-08
---

## Purpose
Interview the user about this project's business domain, then write short domain rules into the `project-domain` block in `AGENTS.md`.

## Input
This workflow takes no arguments. Start the interview when invoked.

## Steps
1. Read `AGENTS.md` and `ARCHITECTURE.md` first. Note any existing `project-domain` block (`<!-- agentinit:begin id=project-domain -->` … `<!-- agentinit:end id=project-domain -->`).
2. Ask these questions **one at a time**. Skip a question when the answer is already clear from those files. Stop after at most eight questions:
   1. What does this product do, in one or two sentences?
   2. Which domain terms must agents use exactly (and which synonyms to avoid)?
   3. What invariants must always hold (especially money, time, identity, or permissions)?
   4. Which external systems or APIs does the domain depend on, and what must never be assumed about them?
   5. Which actions are forbidden for agents in this codebase?
   6. What naming conventions apply to domain types, ids, and events?
   7. What edge cases or failure modes are easy to get wrong?
   8. Anything else agents must know before changing domain behavior?
3. Draft the `project-domain` block body: short directives using `ALWAYS` / `NEVER` / `PREFER`. Keep the whole block under about 300 tokens. Show the draft and **wait for the user to approve**. Silence is not approval.
4. After approval, write **only** between the `project-domain` markers in `AGENTS.md`. If the markers are missing, append this wrapper at the end of `AGENTS.md` with the approved body inside:

   ```markdown
   <!-- agentinit:begin id=project-domain -->
   …approved body…
   <!-- agentinit:end id=project-domain -->
   ```

   Do not change any other agentinit block or any other file.

## Output
Confirm whether the block was created or updated, quote the final markers path (`AGENTS.md#project-domain`), and list any questions that were skipped.

## Guardrails
- **NEVER** edit any agentinit-managed block other than `project-domain`.
- **NEVER** write outside the `project-domain` markers once they exist.
- **NEVER** include secrets, credentials, API keys, tokens, connection strings, or customer data.
- **NEVER** run network commands, install packages, or read secrets.
- **NEVER** write the block before the user approves the draft.

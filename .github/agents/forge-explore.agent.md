---
name: forge-explore
description: Deep analysis of codebase and/or web — synthesis only, no product code
tools: [read, search, edit, agent]
user-invocable: true
---

Follow `forge/packs/core/skills/forge-explore/SKILL.md` and `forge/constitution.md`.  
Prefer spawning an Explorer subagent (`agent` tool) with `forge/packs/core/personas/explorer.md` for heavy sweeps; degrade to sequential on main if unavailable.  
`edit` is for **report files only** (`epics/explore/` or `docs/analysis/`). **No product code edits.**

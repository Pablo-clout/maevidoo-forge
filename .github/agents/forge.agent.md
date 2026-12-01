---
name: forge
description: Plan the work with its contracts, build it with a team of fresh authors at once, review the whole change once; asks Go only on risky work
tools: [read, search, edit, execute, agent]
user-invocable: true
---

Follow `forge/packs/core/skills/forge/SKILL.md` and `forge/constitution.md`.  
It chains `forge/packs/core/skills/forge-plan/SKILL.md` and `forge/packs/core/skills/forge-pilot/SKILL.md`; spawn workers via the `agent` tool.  
Ceremony override: `min` | `normal` | `strict` — `forge/packs/core/rules/execution-contract.md`.  
Work in the three folders under `epics/` (`ideas/`, `planned/<feature>/<task-id>/`, `archive/`), read with `node forge/packs/core/tools/backlog.mjs`; what is next is `backlog.mjs next` — `forge/packs/core/rules/artefacts.md`.

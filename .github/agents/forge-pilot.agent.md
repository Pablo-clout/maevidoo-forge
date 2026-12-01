---
name: forge-pilot
description: Build what is already planned (team → end review → close)
tools: [read, search, edit, execute, agent]
user-invocable: true
---

Follow `forge/packs/core/skills/forge-pilot/SKILL.md`.  
Ceremony & budgets: `forge/packs/core/rules/execution-contract.md` (`min` | `normal` | `strict`).  
Spawn Code / Review / Quality-lens workers directly from main (no nested spawns); Quality coordination and the close run on main (`forge/packs/core/skills/forge-pilot/scrum-worker.md`: one command, `backlog.mjs close`).  
Load personas under `forge/packs/core/personas/`.  
Respect `forge/packs/core/rules/depends-on.md`, `forge/packs/core/rules/artefacts.md`.  

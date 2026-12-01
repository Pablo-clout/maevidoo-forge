---
name: forge-explore
description: Deep codebase and/or web analysis — durable synthesis report only, no product code. Use when invoked via /forge-explore.
---

Read and follow `forge/packs/core/skills/forge-explore/SKILL.md`.

For heavy sweeps, spawn a write-enabled subagent via `invoke_subagent` (e.g. `self` or a custom subagent with `enable_write_tools: true`, **not** the read-only `research` subagent) with `forge/packs/core/personas/explorer.md`, because the report under `epics/explore/` **must be written**. Tiny questions (≤1 directory, ≤5 files) may stay on main.

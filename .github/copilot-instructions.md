# Forge — Copilot adapter (thin)

Follow **`AGENTS.md`**, then `forge/constitution.md` and `forge/project.md`.  
Workflow logic: `forge/packs/` — do not duplicate the charter here.

## Agents

Seventeen custom agents (`forge-init` … `forge-ui-detail`) — see **AGENTS.md** command map.  
Each points at `forge/packs/core/skills/<name>/SKILL.md`.

## Copilot load budget (crash prevention)

- Hop-1: **≤3** `read_file` (skill/workflow + task paths). Do **not** load product lenses in hop-1.
- Product lenses (`po`/`bo`/`ux`; `marketing`/`psycho` with pack `product-plus`): hop-2+, **≤3** files, signal-matched only — `forge/packs/core/rules/product-lenses.md`.
- Pilot: up to 8 authors at once, all reviewers of the end review at once — `forge/packs/core/rules/execution-contract.md`.
- Never put the full persona catalogue into agent YAML `rules:` frontmatter.
- Emit `🧩 Ceremony:` / `🧩 Product lenses:` / `🧩 Loaded:` traces in task `notes.md`.

## Degradation

If the `agent` tool is unavailable: run Orient/Review sequentially on the main thread **only** after stating the degradation; still write `notes.md` / `review.md`. Prefer environments where `agent` works for `/forge` and `/forge-pilot`.

## MCP

Off by default. Use `read`, `search`, `edit`, `execute`, `agent` only unless org approves more.

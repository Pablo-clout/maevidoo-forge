# Forge — agent charter

Always-on router for every harness. Keep this file short; details live under `forge/`.

1. **Non-negotiables** — `forge/constitution.md`
2. **Project routing** — `forge/project.md` (packs, ceremony default, visual_qa)
   **What the product is** — `docs/vision.md` (the human's document: vision, big features, architecture, UI direction; agents propose changes, the human accepts) · **the app as it is** — `docs/features.md` · both belong to the project and live outside `forge/` (`forge/packs/core/rules/product-docs.md`). After installing or upgrading Forge, run `/forge-init`: it moves and consolidates what the project already has.
3. **Skills SSOT** — `forge/packs/core/skills/<name>/SKILL.md`

## Commands

| Command | Role |
|---------|------|
| `forge-init` | Bootstrap `project.md` + packs |
| `forge` | **Default.** Plan the work with its contracts, build it with a team of fresh authors at once, review the whole change once; asks `Go` only on risky work |
| `forge-plan` | Plan only (orient → clarify → artefacts), to approve before any code |
| `forge-explore` | Deep repo/web synthesis (no product code) |
| `forge-pilot` | Build what is already planned (team → end review → close) |
| `forge-review` | Review-only pass |
| `forge-ui-review` | UI/UX review of a running screen (measured) |
| `forge-flow-test` | Walk every user flow of a screen or endpoint (fields, failures, keyboard) |
| `forge-sweep` | Weekly deep check of the whole app: walk every feature, fix on a branch, one report |
| `forge-ui-detail` | The eye for detail: every component close up, side by side, at every width, against principles and anatomy cards |
| `forge-ux-sweep` | Deep UX/UI audit of every screen against the rubric and the app's canon; consistent run to run (UI ledger) |
| `forge-chaos-sweep` | The last net for a stable app: cheap free testers on each workflow, careless on purpose, replaying what they find; checked, then one report; findings only |
| `forge-regression` | The regression pack: the scenarios that must always work, in plain words the human owns, replayed the same way every run; passes or broken |
| `forge-code-sweep` | Deep review of the code as it stands, area by area: security, data, performance, architecture, dead code, tests; measured, checked; findings only |
| `forge-improve` | Turn what the human keeps correcting into lessons the agents follow: seen twice or said as a rule, accepted by the human, at most 30; export of the ones about the agents |
| `forge-debug` | Reproduce → root-cause → minimal fix |
| `forge-smoke` | Dogfood / E2E harness report |

## Ceremony

Optional override: **`min` | `normal` | `strict`**.  
Canon + budgets: `forge/packs/core/rules/execution-contract.md`. Never `min` when visual refs exist.

## Continuity

Durable state: three folders under `epics/` — `ideas/`, `planned/<feature>/<task-id>/`, `archive/` — read with `node forge/packs/core/tools/backlog.mjs` (`list`, `next`, `archive`, `check`), never from a list kept by hand. A session starts with `backlog.mjs next` (and the word left in `epics/_next-task-prompt.md`); a task ends with `backlog.mjs close` — or, failed, stays open and says why (`forge/packs/core/rules/artefacts.md`). Prefer artefacts on disk over long chat.  
**Product lenses** (PO/UX/BO/…) load by task signal — never as slash commands (`product-lenses.md`).

## Packs

Enable via `forge/project.md` → `packs.enabled`. Load rules with `forge/packs/core/rules/pack-loading.md`. Optional: `safety`, `hooks`, `memory-bridge` (yellow).

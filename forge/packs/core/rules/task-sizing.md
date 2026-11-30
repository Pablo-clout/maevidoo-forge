# Rule: task sizing

How `/forge` decides how many tasks a request becomes. **Default: one task.** `forge-plan` § 3c says the same thing.

**Why it matters:** every task costs a fresh author, a plan to read and a set of files; many small tasks multiply that without adding quality. Work several authors can build **at once** is the main reason to cut (measured 30 Nov 2026).

## What a task is

One slice of behaviour that:

- **one fresh author builds in one pass**, and
- has **at least one acceptance criterion of its own**, verifiable without the other tasks.

A task is a deliverable, not an activity.

## Cut only when

- **Several authors can build it at once:** the cut follows **parts of the code that do not overlap**, each task a slice that owns its files (and its `areas`, `forge/packs/core/rules/depends-on.md`). Same file edited by two tasks → one task, or `shared`.
- **Different risk needs a different ceremony:** a migration (governed) next to a label change (lite).
- **The human asked for that split:** keep it as stated.

## Never cut

- **By activity** — "implement", "write tests", "QA", "docs" are steps inside one task.
- **By layer for its own sake**, by checklist item, or to make a plan look thorough.

## Merge test (before the Go gate)

For each pair of planned tasks:

1. Would two authors edit the same files? → **merge**.
2. Would one of them have no acceptance criterion of its own? → **fold it into the other** as a DoD line.

## Counts

- Most requests: **1 task**. A feature: **1–4 tasks**; up to **8** in a plan. More → probably two features: say so and ask (`forge/packs/core/rules/asking.md`).
- Record the reasoning in one line in `feature.md` Notes (`sizing: 3 tasks — API, client, migration; no shared files`). Each is written in full; what is outside the work asked for is an idea (`node forge/packs/core/tools/backlog.mjs idea`).

# Rule: depends_on, what may run together, and the unattended queue

When a task or feature declares dependencies, **enforce order** — do not parallelize across missing commits.

## Fields (`task.md` § Meta)

```yaml
depends_on: []           # task ids of the same feature, or full names (feature/id): each must be closed before this one starts; `<task>@landed`: landed is enough
areas: []                # where the task works (forge/project.md → areas); `shared` when it changes shared code
```

The order is never written anywhere else: no table of tasks, no numbered list to keep in step. One script reads the fields and says what follows (`forge/packs/core/tools/backlog.mjs`).

## Rules

1. **What can start is asked, not worked out:** `node forge/packs/core/tools/backlog.mjs next`. It lists the planned tasks whose every dependency is **closed** — a dependency is closed when its archive file exists (`epics/archive/<year>/<feature>--<task-id>.md`), which only `backlog.mjs close` writes; a task folder still in `epics/planned/` is open, whatever its status says — except for a dependency written `<task>@landed`, which is satisfied as soon as that task is *landed*: `status: done` while still in `epics/planned/`, or closed. Main sets `done` in the provider's `task.md` when it lands it, and never sets it back for a mend. `next` then lists the reader as ready and says `from the landing of <task>`; `check` still names the `done` task as not closed. Under *waiting* it names what each other task waits for, and a loop of tasks that wait for each other for ever; apart, a task whose dependency exists nowhere (`backlog.mjs check` gives the command that puts it right). Before `/forge-pilot` on task B: B is in the list, or stop.
   **Inside one run the shapes replace the order:** tasks of one plan that are built together have **no `depends_on` between them** — what one needs from another is in its `## Shared shapes`, and a missing piece is stood in for. A reader that needs the provider's real code writes `<provider>@landed`; a plain `depends_on` is for what must be **closed** first: that task is a later wave, built after the first wave's close, with its own end review.
2. **What may run together comes from `areas`:** in every project, no field says it and none is kept by hand — two tasks may run at the same time only when each names its areas, neither has a bare `shared`, and the areas do not overlap (`shared:<part>`, as `shared:db`, names one shared part: two with different parts do not overlap; a bare `shared` is all the shared code and runs alone; a malformed part reads as bare `shared`) — `backlog.mjs next` says so on each line (`can run together with: …`). A task with no area may touch anything: it runs alone. In a project without an area map, the planner still writes `areas` on each task of a plan of several tasks: one word naming the part of the files the task owns, `shared:<part>` for the shared part it edits (`shared` alone only when it edits all of it). **A ready task that runs alone and provides what the others read (its `## Shared shapes` are theirs) is built first**, alone, and landed — not closed; the others name it `@landed`; the others then start together from that commit, on the real code and no stand-in. Main builds together the ready tasks of which every pair may run together; a task alone that provides nothing to them comes after. One end review for the lot. **Together means started together:** each task has its own fresh author and, where the host has worktrees, its own worktree; main lands each in turn on the working branch (`execution-contract.md` § Pilot budget); at most 8 at once. A host without worktrees → one after another, still one fresh author each.
2b. **A wide team, when the human asks for it** — the word `wide` on `/forge` or `/forge-pilot`, or `profiles.team: wide` in `forge/project.md`. Every ready task of the plan starts at once, whatever its areas, the readers of a provider too; up to 8. Nobody waits: what a task needs from another and that is not there yet, its author writes as the smallest version from `## Shared shapes`, marked `STAND-IN for <task>: <what>`. Each author merges the working branch before it lands, settles its conflicts keeping what both tasks need, lands early and often; a stand-in gives way to the real thing when its owner lands, and the last to land removes what is left of them. Then the whole suites, the end review and the one mend, as always — and the seams reviewer first, for the rules written twice. At most two authors with a browser (`execution-contract.md` § Pilot budget): the others' screens are opened at the mend. Why: where tasks are long, waiting for files to be free costs more than conflicts. Measured 30 Nov – 1 Dec 2026 on a local copy of a real project: five tasks the plan had queued, built at once on the same files, landed in 18 minutes against about two hours in turn; eight, the whole lot to green in 1 h 30 against more than 3 h 45 — for 45 USD, with one rule written four times by four authors and fourteen browser journeys red until the mend. Not the default: on work of small tasks more authors bought no time (4, 8, 12 or 16: 6 to 8 minutes each).

3. **Sequential features**: queue gated features; each starts from the branch/commit that includes its dependency — never three worktrees from the same base if F2 needs F1.

## Unattended loop (bounded night / queue run)

Opt-in sequential runner for **already-gated** tasks. Not a new skill — `/forge-pilot` feature-level mode.

** Preconditions**

- Human named the queue — a feature, or the tasks by name — in their message, or in `feature.md` under `## Unattended queue`; their order is `depends_on`, read with `backlog.mjs next`
- The items are the planned tasks of that feature — what `epics/ideas/` holds is not in the queue — each with Goal + DoD + prior **Go** (or queue header says `gate: pre-approved`)
- The human's message contains `unattended` (or the queue header written by the human says so)

** Budgets (hard stop)**

| Cap | Limit |
|-----|-------|
| Tasks in one unattended session | **≤ 5** |
| Wall / hop budget | Honor `execution-contract.md` pilot caps per task |
| Mend per task | **once** (`execution-contract.md` § Multi-agent) |
| Merge stop | Reaching `merge_stop` (`feature.md` → `merge_stop`, default: **end of package**) → **hard stop** to review & merge into the main branch; never silently continue into the next package |
| Stop-on-fail | A High or Critical still open after the mend → stop queue; do **not** start next task |
| Push | **Never** |

** Procedure**

1. `node forge/packs/core/tools/backlog.mjs next` → the first task of the queue it lists as able to start. A task already closed is no longer in `epics/planned/`: nothing to skip.
2. Run the full pilot for that task → the close on main (`backlog.mjs close`, which rewrites nothing by hand; `_next-task-prompt.md` is refreshed just before it) → ask `next` again: the close may have freed the following task.
3. On stop-on-fail: write blocker path + reason into `_next-task-prompt.md`; end session.
4. Announce every task with its human title, task position in the package, package number (and total packages when working on several), and the active merge stop: `🧩 Package p/M (<package title>) · Task k/N — <human title> · merge stop: <stop point>` (omit `/M` when working on a single package).
5. **Merge stop & clean relay:** when the referenced `merge_stop` is reached (default: last task N/N of the package closed), run the full suites + `backlog.mjs status` + `backlog.mjs check`, present the owner's list, and **stop for the human to merge**. When a lot finishes before `merge_stop` or hits the 5-task cap, refresh `epics/_next-task-prompt.md` and end the session cleanly so a fresh successor orchestrator resumes from `backlog.mjs status` + `backlog.mjs next` without context degradation (measured 3 Dec 2026: a fresh successor picked up from `_next-task-prompt.md` alone, built and closed the next task with zero archive reads).

** Forbidden**

- Inventing Go for ungated work
- Parallel tasks across `depends_on`
- Continuing after Critical/High still open after the mend
- UI+refs with `min` / silent skip of the UI reviewer

## Failure mode

If a dependency is still open → stop the pilot and tell the human which task to finish first (`backlog.mjs next` names it under *waiting*). A dependency that exists nowhere is a mistake in the task file, not a blocker: correct `depends_on`. **A dependency that was closed before the three folders** (the project was upgraded in the middle of a feature) has no archive file and never will: it is done, so remove it from `depends_on`; never plan finished work again.

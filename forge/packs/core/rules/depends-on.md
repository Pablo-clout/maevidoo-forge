# Rule: depends_on, what may run together, and the unattended queue

When a task or feature declares dependencies, **enforce order** — do not parallelize across missing commits.

## Fields (`task.md` § Meta)

```yaml
depends_on: []           # task ids of the same feature, or full names (feature/id): each must be closed before this one starts
areas: []                # where the task works (forge/project.md → areas); `shared` when it changes shared code
```

The order is never written anywhere else: no table of tasks, no numbered list to keep in step. One script reads the fields and says what follows (`forge/packs/core/tools/backlog.mjs`).

## Rules

1. **What can start is asked, not worked out:** `node forge/packs/core/tools/backlog.mjs next`. It lists the planned tasks whose every dependency is **closed** — a dependency is closed when its archive file exists (`epics/archive/<year>/<feature>--<task-id>.md`), which only `backlog.mjs close` writes; a task folder still in `epics/planned/` is open, whatever its status says. Under *waiting* it names what each other task waits for, and a loop of tasks that wait for each other for ever; apart, a task whose dependency exists nowhere (`backlog.mjs check` gives the command that puts it right). Before `/forge-pilot` on task B: B is in the list, or stop.
   **Inside one run the shapes replace the order:** tasks of one plan that are built together have **no `depends_on` between them** — what one needs from another is in its `## Shared shapes`, and a missing piece is stood in for. `depends_on` is for what must be **closed** first: that task is a later wave, built after the first wave's close, with its own end review. The pilot never waits on `next` for a task whose dependency is only landed.
2. **What may run together comes from `areas`:** in every project, no field says it and none is kept by hand — two tasks may run at the same time only when each names its areas, neither has a bare `shared`, and the areas do not overlap (`shared:<part>`, as `shared:db`, names one shared part: two with different parts do not overlap; a bare `shared` is all the shared code and runs alone; a malformed part reads as bare `shared`) — `backlog.mjs next` says so on each line (`can run together with: …`). A task with no area may touch anything: it runs alone. In a project without an area map, the planner still writes `areas` on each task of a plan of several tasks: one word naming the part of the files the task owns, `shared:<part>` for the shared part it edits (`shared` alone only when it edits all of it). **A ready task that runs alone and provides what the others read (its `## Shared shapes` are theirs) is built first**, alone, and landed — not closed; the others then start together from that commit, on the real code and no stand-in. Main builds together the ready tasks of which every pair may run together; a task alone that provides nothing to them comes after. One end review for the lot. **Together means started together:** each task has its own fresh author and, where the host has worktrees, its own worktree; main lands each in turn on the working branch (`execution-contract.md` § Pilot budget); at most 8 at once. A host without worktrees → one after another, still one fresh author each.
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
| Stop-on-fail | A High or Critical still open after the mend → stop queue; do **not** start next task |
| Push | **Never** |

** Procedure**

1. `node forge/packs/core/tools/backlog.mjs next` → the first task of the queue it lists as able to start. A task already closed is no longer in `epics/planned/`: nothing to skip.
2. Run the full pilot for that task → the close on main (`backlog.mjs close`, which rewrites nothing by hand; `_next-task-prompt.md` is refreshed just before it) → ask `next` again: the close may have freed the following task.
3. On stop-on-fail: write blocker path + reason into `_next-task-prompt.md`; end session.
4. Announce: `🧩 Unattended: task k/n — <id>`.

** Forbidden**

- Inventing Go for ungated work
- Parallel tasks across `depends_on`
- Continuing after Critical/High still open after the mend
- UI+refs with `min` / silent skip of the UI reviewer

## Failure mode

If a dependency is still open → stop the pilot and tell the human which task to finish first (`backlog.mjs next` names it under *waiting*). A dependency that exists nowhere is a mistake in the task file, not a blocker: correct `depends_on`. **A dependency that was closed before the three folders** (the project was upgraded in the middle of a feature) has no archive file and never will: it is done, so remove it from `depends_on`; never plan finished work again.

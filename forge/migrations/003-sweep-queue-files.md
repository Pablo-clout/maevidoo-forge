# 003 — The sweep queue becomes one file per closed task

Script: `forge/migrations/003-sweep-queue-files.mjs` · applied by `node forge/packs/core/tools/migrate.mjs apply`

## What changes and why

Every close added one row to a table in `epics/to-sweep.md`, at the same line. Two tasks closed on two branches therefore conflicted there each time the branches met — the last file two closes still fought over. The queue is now a folder, one small file per closed task, named like the task's archive file (`forge/packs/core/tools/sweep-queue.mjs`):

| Was | Is now |
|-----|--------|
| one row of the table in `epics/to-sweep.md` whose *Commit* cell holds a task's name (*loans/T02*) | `epics/to-sweep/<feature>--<task-id>.md` |
| a row whose *Commit* cell holds a commit number, or anything that is not a task's name | `epics/to-sweep/<date>--<commit>.md` — in the tool, the entry named by that date and that commit (*2026-10-30/abc1234*) |
| `epics/to-sweep.md` itself | `epics/archive/to-sweep-before-layout-3.md`, intact |

Each file holds what the row held, one per line: `date`, `what`, `mode`, `judged`, `check`, `swept`.

## Which projects need it

A project that has a file `epics/to-sweep.md`.

A project that never closed a task, one whose queue was removed, and one that already has only the folder `epics/to-sweep/` need nothing: only the level is raised.

## What it does

1. It stops before writing anything when `epics/archive/to-sweep-before-layout-3.md` already exists, when a row's file already exists in `epics/to-sweep/`, or when `epics/to-sweep` or `epics/archive` is a file where a folder is needed — it names each path. As for every migration, where git ignores the whole `epics/` the plan is printed and the work is done by hand: move `epics/to-sweep.md` as the plan says, run `apply`, then `sweep-queue.mjs add` once for each row (the tool reads the current layout only).
2. For each row of the table (the header, the rule and a template's example row are not rows): writes `epics/to-sweep/<name>.md` with the row's cells as they are — a mode or a `judged` written by hand is kept, not corrected. Two rows with one name: the first keeps it, the second is `<name>-2` — or the next number no other row asks for.
3. Moves `epics/to-sweep.md` to `epics/archive/to-sweep-before-layout-3.md`, intact: a comment or a note written in it by hand is still there.

It deletes nothing and touches no other file. It imports nothing from Forge's tools: it holds its own copy of the two formats, as they were when it shipped.

## How to check it is done

- `node forge/packs/core/tools/sweep-queue.mjs list` shows as many entries as the table had rows.
- `node forge/packs/core/tools/backlog.mjs check` no longer reports `epics/to-sweep.md`.
- `forge/project.md` has `layout: 3` or more.

Once checked, `epics/archive/to-sweep-before-layout-3.md` can be removed (`git rm`): git keeps it.

## How to undo it

Before committing: the `git reset --hard <commit>` line that `apply` printed. After committing: `git revert` that commit.

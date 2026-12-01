# 002 — The work files move to three folders: planned, archive, ideas

Script: `forge/migrations/002-three-folders.mjs` · applied by `node forge/packs/core/tools/migrate.mjs apply`

## What changes and why

Forge kept its work files under `epics/[E-<theme>/]features/<feature>/tasks/<id>/`, a journal of closed work in `epics/decisions.md` and an index kept by hand in `epics/memory.md`. The index and the journal depended on an agent remembering to update them at each close; on real projects it forgot. The layout is now three folders that are read by walking them (`forge/packs/core/rules/artefacts.md`, `node forge/packs/core/tools/backlog.mjs`):

| Was | Is now |
|-----|--------|
| `epics/E-<epic>/features/<feature>/tasks/<id>/` · `epics/features/<feature>/tasks/<id>/` · `epics/feature-<name>/tasks/<id>/` | `epics/planned/<feature>/<id>/` |
| the `feature.md` of that feature, and its `HOW_AGENTS_USE_THIS.md` when it has one | `epics/planned/<feature>/`, same names |
| the folder `E-<epic>/` | one line `- epic: <epic>` in that `feature.md` |
| `epics/E-<epic>/epic.md` | `epics/archive/epics-before-layout-2/<epic>.md`, intact |
| `epics/decisions.md` | `epics/archive/journal-before-layout-2.md`, intact |

A closed task is from now on one small file, `epics/archive/<year>/<feature>--<task-id>.md`, written by `backlog.mjs close`. The entries of the old journal are not split into such files: the journal is kept whole.

## Which projects need it

A project whose `epics/` holds one of: `epics/decisions.md`; an `epic.md` in an `E-*` folder; a feature folder of the old layout (under `epics/E-*/features/`, under `epics/features/`, or a flat `epics/feature-*`) that has a `feature.md` or a `tasks/<id>/task.md`.

A project with no `epics/` folder, and one that already has only `epics/planned/`, `epics/archive/` and `epics/ideas/`, needs nothing: only its level is raised.

## What it does

1. It stops before moving anything, naming every path, when two feature folders have the same name (in two epics, or in two styles) — in the new layout a feature is one folder — and when a destination already exists. As for every migration, the runner stops the same way on a file git does not track (an ignored note or screenshot inside a task folder): such a file is moved by hand. When git ignores the whole `epics/`, `plan` still prints every move below, from → to, then names that folder once: the moves are made by hand, by the person or their agent, in the order printed; once nothing of the old layout is left, `apply` only records the level.
2. For each feature: moves its `feature.md` (and its `HOW_AGENTS_USE_THIS.md`) to `epics/planned/<feature>/` and each `tasks/<id>/` that holds a `task.md` to `epics/planned/<feature>/<id>/`, with everything in it (`git mv`, so history follows). A flat `feature-<name>` folder keeps its whole name. A folder is moved under the name it has; when that name is one `backlog.mjs close` refuses (a space, an accent, `--`, a leading `_`), its line of the plan says so and gives the `git mv` to make afterwards — `backlog.mjs check` repeats it until it is done.
3. When the feature came from under `E-<epic>/`: adds the line `- epic: <epic>` to the moved `feature.md` (under `## Meta` when there is one) — the only line it adds anywhere. A feature that had no `feature.md` gets one that says only that.
4. Moves `epics/decisions.md` and each `epic.md` to the archive, intact (table above).
5. Removes the folders its moves emptied, and lists as `left where it is` everything it did not take from them and every entry of `epics/` it does not know: a `task.md` that is not in a `tasks/<id>/` folder, a brief, a mockup.

It deletes nothing, and never touches `epics/memory.md`, `epics/_next-task-prompt.md`, `epics/to-sweep.md`, `epics/sweeps/`, `epics/lessons-inbox.md`, `epics/explore/` or `epics/.board/`. It rewrites no link inside the moved files: a link from a `feature.md` to `tasks/<id>/task.md` now reads `<id>/task.md`, and a `## Tasks` table there is left as it was written — `/forge-init` shows it afterwards.

What a script cannot decide is asked by `/forge-init` afterwards: turning a plan written elsewhere into ideas, proposing the old `epic.md` texts for `docs/vision.md`, removing the moved journal with `git rm`, installing the optional git hooks.

## How to check it is done

- `node forge/packs/core/tools/backlog.mjs list` shows every task that was moved.
- `node forge/packs/core/tools/backlog.mjs check` reports nothing of the old layout — only what was already misplaced before (the lines `left where it is` of the plan).
- `forge/project.md` has `layout: 2` or more.

## How to undo it

Before committing: the `git reset --hard <commit>` line that `apply` printed. After committing: `git revert` that commit.

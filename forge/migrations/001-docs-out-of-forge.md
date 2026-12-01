# 001 — The feature map, the UI canon and the sweep ledger leave forge/ for docs/

Script: `forge/migrations/001-docs-out-of-forge.mjs` · applied by `node forge/packs/core/tools/migrate.mjs apply`

## What changes and why

`forge/` is installed, replaced at each update and can be removed. What describes the product belongs to the project and must survive that (`forge/packs/core/rules/product-docs.md`). Earlier versions of Forge kept three of the project's documents beside `forge/project.md`:

| Was | Is now |
|-----|--------|
| `forge/features.md` | `docs/features.md` |
| `forge/ui-canon.md` | `docs/ui-canon.md` |
| `forge/sweep-ledger.md` | `docs/sweep-ledger.md` |

Until they are moved, the sweeps do not find them and start a second map and a second ledger. Earlier versions asked the agent to make this move from a paragraph of prose; this migration makes it a command.

## Which projects need it

A project that still has one of the three files in the left column. A project that has none of them needs nothing: only its level is raised.

A project that says in `forge/project.md` → `docs` where it keeps one of these documents gets it moved to that path. If that path is the old place itself, the document stays where the project wants it.

## What it does

1. If an old file and its new place both exist, it stops before moving anything and names them: two maps are merged by a human. It stops the same way, as the runner does for every migration, when one of the documents is not tracked by git or when `docs` is a symbolic link.
2. Moves each old file to its new place (`git mv`, so history follows).
3. Inside the moved files, rewrites the three old paths to the new ones.

Nothing else is moved, read or rewritten: not the vision, not `epics/`, not the project's own documents.

## How to check it is done

- None of the three old files exists; the documents the project had are under `docs/` (or where `forge/project.md` → `docs` says).
- `forge/project.md` has `layout: 1` or more.
- `node forge/packs/core/tools/migrate.mjs status` no longer lists 001.

## How to undo it

Before committing: the `git reset --hard <commit>` line that `apply` printed. After committing: `git revert` that commit. By hand: move the three files back and remove the `layout:` line.

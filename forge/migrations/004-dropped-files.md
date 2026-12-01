# 004 — The files Forge no longer ships are removed from forge/

Script: `forge/migrations/004-dropped-files.mjs` · applied by `node forge/packs/core/tools/migrate.mjs apply`

## What changes and why

The installer copies over and deletes nothing. So a rule, a template or a tool that an older Forge shipped and a newer one dropped stays in an upgraded project: an agent that searches `forge/` finds it and may follow a rule that no longer exists (a journal to fill, an epic file to write). This migration removes those files. Their list is in the script, path by path — 31 files under `forge/packs/core/` (`personas/`, `rules/`, `templates/`, `tools/`), every one read from Forge's own git history: shipped by some version, absent from this one.

## Which projects need it

A project that still holds at least one file of the list — one installed before the file was dropped, then upgraded.

A project installed from a recent Forge holds none: only its level is raised.

## What it does

1. For each path of its list that is a file in the project: removes it (`git rm`). The plan shows each one on a line `delete forge/…`, before anything is done.
2. A path of the list that is absent is skipped.

It touches nothing outside `forge/` and never `forge/project.md`: the runner's `remove` refuses any other path, whatever a script asks. It removes no folder, no adapter (`.claude/`, `.cursor/`, `.github/`), nothing under `docs/` or `epics/`, and no pack you added.

**A file you changed.** The script knows a path, not who wrote what is at it: a dropped file you edited since the install — or a file of your own you put at one of these exact paths — is removed like the others. Read the `delete` lines of the plan before you answer `Apply`; what you want to keep, take back afterwards with `git checkout <commit> -- <path>` (the commit `apply` prints), under another name if it must stay in `forge/`.

## How to check it is done

- `node forge/packs/core/tools/migrate.mjs status` no longer lists 004.
- `git status` shows the removed files as deleted, staged, and nothing else but `forge/project.md`.
- `forge/project.md` has `layout: 4` or more.

## How to undo it

Before committing: the `git reset --hard <commit>` line that `apply` printed. After committing: `git revert` that commit. One file only: `git checkout <commit> -- <path>`.

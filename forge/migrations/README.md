# Migrations — the journal of Forge's structural changes

Forge is updated in projects that already use it. When an update changes where something lives, the project's files have to follow. Each such change is written here once, as a numbered migration, and `/forge-init` applies the ones a project is missing — in order, after showing the plan and asking. Nobody has to write a prompt to explain an update, and no file is moved because an agent read a paragraph one way or another.

- **The journal:** this folder. A migration is two files, always both: `NNN-<name>.md`, the notice, says what changes and why; `NNN-<name>.mjs` does it.
- **The project's level:** `layout: <n>` in `forge/project.md` — the number of the last migration applied; absent means 0.
- **The runner:** `forge/packs/core/tools/migrate.mjs`. It is the only thing that writes `layout:`.

```bash
node forge/packs/core/tools/migrate.mjs status          # the project's level, Forge's, what is pending (exit 3 when something is)
node forge/packs/core/tools/migrate.mjs plan            # every file each pending migration would move, create, rewrite or delete — changes nothing
node forge/packs/core/tools/migrate.mjs apply           # runs them in order, on a clean git tree; commits nothing; prints the command that undoes it
node forge/packs/core/tools/migrate.mjs init            # a new project: writes the latest level, runs nothing
```

`plan` and `apply` start from the same place and refuse the same things (exit 2): a folder that is not a git repository, no `forge/project.md`, a tree that is not clean, a repository with no commit, a file git was told not to look at (`assume-unchanged`, `skip-worktree`: an edit there would not be seen, nor given back). `apply` stops at the first migration that fails; the level stays at the last one that succeeded. After a stop, what was done is committed (or undone) before `apply` runs again: it starts from a clean tree every time.

**It changes only what git can give back.**

- **It touches only files git tracks.** Moves are `git mv`, a removal is `git rm` and what is written is staged, so one command undoes a whole run, completely: the `git reset --hard <commit>` that `apply` prints at the end.
- **It refuses what git could not undo**, and names each file: a file git ignores or was never given (moved alone, inside a folder to move, or rewritten), a path git's ignore rules cover — to create, rewrite or move a file there, even one that was added by force —, a symbolic link anywhere on a path (read, moved or written through), a path outside the project or in `.git`, and `forge/project.md` itself under the same rules. What to do is in the message: move the file by hand, or stop ignoring it and commit, then run again; system litter (`.DS_Store`, `Thumbs.db`, `desktop.ini`) is to delete.
- **A refusal comes before anything is changed.** `plan` shows it (exit 1), and `apply` plays the whole run dry before its first change: when any pending migration would be refused, it refuses the run (exit 2) and the project is untouched — the migrations before that one included.
- **A migration that fails for real is undone before the tool exits**, by git, to what the migration before it left: the level stays at the last one that succeeded. A script that changed a file without the helpers counts as a failure: the files are compared with git's index after each migration. If the undo fails too (git is busy, or a file git never knew is left), `apply` says so in capitals and names what is left. In every case it ends with the `git reset --hard <commit>` line.
- **A folder git ignores whole** (an `epics/` kept out of git) **is done by hand.** `plan` still goes to the end and prints every change it would make there, from → to, then names the folder once (exit 1); `apply` refuses the run. The person, or their agent, makes those changes; `apply` then finds nothing left to move and records the level. There is no other way on: Forge does not put an ignored folder in git.
- **Empty folders are not git's.** One that a run made or removed can stay so after an undo; no file is concerned.

`init` writes the latest level in a new project and runs nothing. It refuses when a script finds something of an older layout.

## When a change needs a migration

When it changes something **a project that already uses Forge has on disk**:

- the path or the name of a file or folder the project owns (under `docs/`, `epics/`, `tests/regression/`, beside `forge/project.md`);
- the name, the place or the meaning of a key in `forge/project.md`;
- the format of a file Forge writes in the project and reads back (a ledger, a queue, a journal), when the old format is no longer read.

It does **not** need one when only files that Forge ships change (`forge/packs/**`, the adapters): the installer replaces those. A file Forge **stops shipping** does: the installer deletes nothing, so the path goes in the list of the next migration, which removes it with `project.remove` (as `004-dropped-files.mjs` does) — the list lives there, never in the installer.

**A structural change without its migration is not finished.** The same commit carries the change, the migration and the line in `CHANGELOG.md`.

## Adding one

1. Take the next number. Numbers are consecutive from 001 and never reused; a migration that shipped is never edited to do something else — a correction is a new migration.
2. Write `NNN-<name>.md` from the template below.
3. Write `NNN-<name>.mjs`. A notice with no script is refused by the runner: what needs judgement (merging two documents, choosing between two contents) is not a migration — the script moves what is mechanical, throws where two contents meet, and `/forge-init` asks the human the rest afterwards.
4. Add a fixture project to `tests/harness/validate-migrate.py`: one that needs the migration, one that does not.

### The `.md`

```markdown
# NNN — <one line: what changes>

## What changes and why
## Which projects need it
<how to recognise one — and what a project that does not need it looks like>
## What it does
<step by step>
## How to check it is done
## How to undo it
```

### The `.mjs`

```js
export const summary = 'one line, shown by status and plan';

/** Does this project need it? false = already in the new shape: it is skipped and its level raised. */
export function detect(project) {
  return project.exists('old/place');
}

/** Does it. Returns the list of its actions. */
export function run(project, { dryRun }) {
  project.move('old/place', 'new/place');                  // a file or a folder; never overwrites
  project.write('new/place/index.md', project.read('new/place/index.md').replace('old/place', 'new/place'));
  return project.actions;
}
```

`project` is given by the runner. Paths are relative to the project's root, with `/`.

| | |
|---|---|
| `project.exists(path)` · `project.isDir(path)` | is there something at that path; is it a folder. `'.'` is the project's root, for these two and `list` only |
| `project.read(path)` | the text of a file. A binary file (an image, an archive) is an error: it can be moved, never read or rewritten |
| `project.list(folder)` | the names directly inside, sorted: `[]` for an empty folder, `null` when nothing is at that path; a file is an error |
| `project.move(from, to[, note])` | moves a file, or a folder with all it holds (`git mv`); an existing destination is an error, and so is a file git does not track |
| `project.write(path, text[, note])` | creates or rewrites a text file, staged; nothing happens when the text is the same; a file git does not track, or would ignore, is an error |
| `project.removeEmptyDir(folder[, note])` | removes a folder that holds nothing; a folder that holds anything is an error |
| `project.remove(file[, note])` | removes one file **Forge itself shipped** (`git rm`): only under `forge/`, never `forge/project.md`; any other path, a folder, a file git does not track is an error |
| `project.leave(path[, note])` | changes nothing: one line of the plan, `left <path> (left where it is)`, for something the migration saw and did not take |
| `project.actions` | what the five above recorded so far: `{ type: 'move' \| 'create' \| 'rewrite' \| 'rmdir' \| 'delete' \| 'left', … }` — what `run` returns |
| `project.layout` · `project.root` | the level before this migration (its number minus one); the absolute path of the project |

Rules a script keeps:

- **It changes the project through `project.move`, `project.write`, `project.removeEmptyDir` and `project.remove` only.** Under `plan`, `dryRun` is true: they then change nothing and the helpers answer as if they had, so the plan is what `apply` will do, and the next migration is planned on the tree this one would leave. A script that touched the disk any other way would escape the plan, the refusals and the undo. The runner prints its own record of what the helpers did, whatever `run` returns.
- **It deletes no file of the project.** A file of the project that is no longer wanted is moved, and the `.md` says where. The one removal there is, `project.remove`, takes an exact path under `forge/` that an older Forge shipped: the script lists those paths one by one (no pattern, no folder), and its `.md` says that a file the person changed at such a path cannot be told from the shipped one. A folder emptied by its moves is removed with `removeEmptyDir`, so that `detect` on the old folder becomes false.
- **Splitting a file into several:** write each part with `project.write`, then move the original to a kept place beside them (`project.move('journal.md', 'journal/journal.before-NNN.md')`). The original is never deleted and never left where `detect` would find it again.
- **It never overwrites.** When the old place and the new place both exist, it throws, before its first move, with the two paths and what the human should do.
- **It never writes `layout:`.** The runner does, after `run` returned.
- **`detect` is true only for a project that still has the old shape**, so that applying twice changes nothing.
- An error is thrown with a sentence a human can act on; the runner stops there and prints it.
- No dependency, no network, nothing outside the project.

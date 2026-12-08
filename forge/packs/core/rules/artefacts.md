# Rule: artefacts

Durable state for work tracking: truth hierarchy, the three folders under `epics/`, handoff-first, and the close.

## Truth hierarchy (SSOT)

1. **Code that runs, with its passing tests** — behaviour ground truth  
2. **Task DoD / AC** (`task.md`) — the agreed contract for this task  
3. **README / architecture notes** — brought in line with (1) and (2)  
4. **`epics/` notes and archive entries** — dated snapshots, read for context and never as a spec; when one disagrees with running code, the code wins and the note gets corrected

Markdown vs code mismatch → **sync pause**. Resolving a conflict by trusting whichever document happens to be easiest is forbidden.

## Epics layout

Three folders, and this is the only layout.

```text
epics/
  ideas/<slug>.md                         # what comes later: a title and a few lines — may name its feature, what it waits for, its areas
  planned/<feature>/feature.md            # optional: goal, scope, the feature's own decisions; `epic: <name>` when it belongs to a larger theme
  planned/<feature>/HOW_AGENTS_USE_THIS.md  # governed UI cold-start only (template how-agents-use-this.md)
  planned/<feature>/<task-id>/task.md     # what is being worked on
                              notes.md    # agent working file: orient, plan, reuse, decisions, code handoff, self-check
                              review.md   # main only: the end review (one sub-section per reviewer) and the mend
                              evidence/   # UI tasks only (cited as `evidence/…`, relative to the task folder): visual.md + author screenshots; qa/ = the tester's own captures
  archive/<year>/<feature>--<task-id>.md  # one closed task: a first line, then at most three lines
  _next-task-prompt.md                    # the word left for the next session
  memory.md                               # the project's conventions
  to-sweep/<feature>--<task-id>.md        # the sweep queue
  sweeps/  lessons-inbox.md  explore/  .board/
```

**The state is read from the folders, never from an index**, by one script — `node forge/packs/core/tools/backlog.mjs` — which is the only parser of task files, for the agents and for the board:

```bash
backlog.mjs next [--n 5] [--area …]                  # what is in progress, then what can start: every depends_on closed — a session starts here
backlog.mjs status [--json]                          # progress (closed/total %), package p/M & task k/N with merge_stop, HEAD, dirty worktrees
backlog.mjs audit [--json]                           # 0-token layout audit & refactor plan for chaotic repos (used by /forge-scrum)
backlog.mjs list [--status …] [--feature …] [--area …]   # every task, with what a file is missing
backlog.mjs archive [--feature …] · show <feature>/<task-id>   # the closed tasks, each with its commit on the main branch
backlog.mjs check                                    # what was forgotten + unknown files/folders at epics/ root (exit 3) — run at command start
```

- **Never create ad-hoc files or folders at `epics/` root** (no manual status lists, session notes, or briefs there — use `docs/`, `epics/ideas/`, or `epics/_next-task-prompt.md`). `backlog.mjs check` flags them, `backlog.mjs close` refuses newly created ones, and `/forge-scrum` cleans up chaotic repos.

- **A task's name** is its numbered package and task slug — e.g. *01-loans/02-record-due-date* — with a plain human title in `task.md` (never a bare code). When naming a task in chat or reports, show Package p (p/M when working on several packages) · Task k/N (out of how many tasks the package had) + human title. One folder level, by feature; **no folder per area and none per epic**: the area is a field of the task (`areas:`, `shared` when it changes shared code), the epic a line of `feature.md`.
- **Three files per task** (plus `evidence/` for UI). No other handoff, memory, sketch or task-list file — a new kind of note, a delta spec included, becomes a section of `notes.md`. How many tasks: `forge/packs/core/rules/task-sizing.md` (default one).
- **A task not started is detailed**: it has acceptance criteria, in any shape — else `backlog.mjs check` says so and `next` does not offer it. One in progress or done is never asked for them.
- **An idea** is what comes later: `backlog.mjs idea "<title>" [--feature …] [--depends …] [--areas …]` writes it. `/forge-plan` details it into a task when its turn comes, and deletes its file.
- **`feature.md` is optional** — a single task needs none — and never holds a table of its tasks.
- **Status lives in one place:** `task.md` Meta. **Order** and what may run together: `backlog.mjs next` (`depends_on`, `areas`).
- **`planned/` holds open work only.** A task leaves it by `backlog.mjs close` (§ Close-out), the only thing that writes `archive/` (pass `--keep-package` when a multi-wave package keeps its `feature.md` for later waves, and close it later with `backlog.mjs close-package <feature>`).

### The archive file

`epics/archive/<year>/<feature>--<task-id>.md`, five lines at most, written by `close`:

```text
2026-11-27 · loans/T02 · Lending an item records who has it and until when
  - kept the due date in the address — a reload keeps it
  - rejected: a modal, it hid the list
```

Line 1: the date, the task's name, **one sentence of what shipped**. Then 0 to 3 decisions that still matter, or what was rejected and why. 

**The detail of a closed task lives in git**: the commit that closes it, found each time by `backlog.mjs show <feature>/<task-id>` whatever was squashed or reworded. **No commit number is ever written in a file.**

### Three terms of memory

| Term | Where | What becomes of it |
|------|-------|--------------------|
| Short — one task | `task.md`, `notes.md`, `review.md`, `evidence/` | removed at close; one archive file and one commit remain |
| Medium — one feature | `epics/planned/<feature>/feature.md` | removed with the folder when the feature's last task closes; what must outlive it has gone up a level before |
| Long — the product | `docs/vision.md`, `docs/features.md`, `docs/lessons.md` | never archived; changed by a proposal the human accepts (`forge/packs/core/rules/product-docs.md`, `forge/packs/core/rules/lessons.md`) |

A task reads its feature's `feature.md` and that feature's closed tasks (`backlog.mjs archive --feature <feature>`).

Explore → `epics/explore/` when present; else `docs/analysis/EXPLORE-*.md`.

## Memory files

| File | Role | Cap |
|------|------|-----|
| `epics/memory.md` | The project's conventions (template `forge/packs/core/templates/memory-epics.md`) — no index, no table | a few lines |
| `epics/_next-task-prompt.md` | The word left for the next session: context only, written by main just before `backlog.mjs close`, whose commit carries it. What is next is `backlog.mjs next` | a paragraph |
| `epics/ideas/<slug>.md` | What comes later, one item a file (template `forge/packs/core/templates/idea.md`) | small; planned or deleted, never left to rot |
| `epics/sweeps/<date>.md` · `ux-<date>.md` · `chaos-<date>.md` · `code-<date>.md` · `regression-<date>.md` | One report per run of a sweep, committed; the skill that writes it says its shape. The folder of the same name beside it (captures, replay files, the report's data) is **git-ignored** and stays on the machine | keep the last few; older ones are in git history |
| `docs/regression.md` · `tests/regression/` | The regression pack: the human's scenarios in plain words, and one recorded script per scenario (`/forge-regression`) — committed | 10 to 25 scenarios |
| `docs/code-ledger/<area>.md` | What `/forge-code-sweep` found in one area, what the human decided, and the backlog of minor findings the tasks of that area clean up — committed | closed entries older than a year may go |
| `docs/lessons.md` · `epics/lessons-inbox.md` | The lessons the agents read by scope (the human's file), and the inbox of single observations written at each close (`forge/packs/core/rules/lessons.md`) — committed | 30 lessons; inbox lines alone for 90 days are dropped |
| `docs/vision.md` · `docs/features.md` | What the product is, and the map of the app as it is; changed only by a proposal the human accepts (`forge/packs/core/rules/product-docs.md`) — committed | about 120 lines · 5 to 20 features |
| `docs/sweep-ledger.md` · `docs/ui-canon.md` | What the sweeps already fixed, decided, validated or asked, and the app's UI canon (`forge/packs/core/rules/sweep-ledger.md`) — committed | ledger ≈ 200 entries, then prune old `fixed` ones |
| `epics/to-sweep/<feature>--<task-id>.md` | The queue of what shipped since the last sweep: one small file per closed task, with who judged it and what to check. Written by `backlog.mjs close`; read, corrected and marked with `node forge/packs/core/tools/sweep-queue.mjs` (`list`, `edit`, `swept`) — never by hand. | an entry lives until swept |
| task `notes.md` | Agent working file (template `forge/packs/core/templates/notes.md`) — removed at close | concise |
| task `review.md` | The end review and the mend (template `forge/packs/core/templates/review.md`); layout of a run of several tasks: `execution-contract.md` § Judges — removed at close | ≤7 findings per reviewer |

**Sync pause:** pause → re-read task + docs + code → decide → act once → verify DoD. A fix that failed twice gets logged and replaced by a different angle.  
**Triggers:** the close on main writes the context paragraph of `_next-task-prompt.md`, then runs `backlog.mjs close`.

**Optional external memory:** Pack `memory-bridge` (opt-in, yellow) documents claude-mem / mem0 adapters — never required for daily Forge.

## Briefs

User-authored brief `.md` in scope ⇒ `forge/packs/core/rules/brief-fidelity.md`: `brief_source:` in feature + task meta; objective, detailed scope, out-of-scope, skills, "done when" (→ AC/DoD) and refs preserved; any drop logged `omitted: …` in task notes. AC come from brief **+** Align, never Align alone.

## Links

Artefacts are **human-reviewable first** ⇒ `forge/packs/core/rules/link-density.md`: every SSOT asset, brief, task file and continuity pointer is a clickable repo-relative reference. `feature.md` is the hub; folder-only refs fail density when files exist (governed UI / any `visual_refs`).

## Handoff-first

Worker writes its section → main gets **file + section + ≤15-line digest** (`execution-contract.md` § Subagent return).  
Builders (Orient, Code, Debug) write `notes.md`; reviewers return their findings to main, which writes them in `review.md`. Personas load by role from `forge/packs/core/personas/`.

## Non-negotiables

1. Layout is user-repo state (not framework publish tree).  
2. No index, no journal, no commit number in a file: nothing an agent has to remember to update.

## Close-out (Scrum cleanup)

**Working files are disposable; what remains is one small file and one commit.** After the code is committed, handoffs, reviews and evidence describe a plan, not the product — an agent that reads them later mistakes them for current truth.

- **Closing is one command, all of it or nothing**: `backlog.mjs close`, run as `forge/packs/core/skills/forge-pilot/scrum-worker.md` says — for `/forge`, `/forge-pilot` and `/forge-debug` alike.
- **It refused: correct what it names, run it again.** It says each reason itself, with the way on, and has changed nothing. Never do by hand what it refused to do.
- **Order matters:** code committed → `backlog.mjs close`. The acceptance criteria disappear with the task folder: what the sweep must check goes in `--check`.
- **Bugs noted.** A defect seen on the way and not fixed — outside the request, or too large for the task — is an idea whose title starts with `Bug:`, with where it was seen and how to see it again in its text (`backlog.mjs idea "Bug: <what>" --from "<task>" --text "<where, how>"`, or `--idea "Bug: …"` at close). A pile nobody empties only grows: `backlog.mjs ideas --bugs` lists them oldest first, and `/forge-sweep` starts with the oldest (its § 0).
- **Nothing that is still to do stays in the archive.** An open finding is an `--idea`; a decision that binds the future goes to `docs/vision.md` or `docs/lessons.md`, by a proposal the human accepts.
- **Only Forge-generated files are deleted** — and for good: `task.md`, `notes.md`, `review.md`, `evidence/`, whether git holds them or not. A brief, a mockup or an SSOT ref lives outside the task folder.
- **`backlog.mjs check`, at the start of every command; put right what it lists, as it says.**
- **Standalone reviewers leave nothing either.** `/forge-review`, `/forge-ui-review`, `/forge-flow-test` and `/forge-ui-detail` run outside a task reply in chat; their screenshots and scripts live in a scratch folder outside the repository.

# Skill: /forge-pilot

**Purpose:** Build what is planned. Main orchestrates: one fresh author per task, those that can go together at once; fresh reviewers at once on the whole change; each finding mended once; the close. Rules: `forge/packs/core/rules/execution-contract.md`.

## Who does what

Author and reviewers are always **separate Tasks, all spawned by main — no nested spawns** (a worker never spawns a worker). **An author is one fresh Code agent for one task**, never one for several. **A reviewer is always a fresh Task**: one that shares the author's context inherits its blind spots. Main never codes and never reviews; the close is one command main runs itself — do not spawn a Scrum Task.

| Phase | Who | Fresh Task? | Follows | Writes |
|-------|-----|-------------|---------|--------|
| **A Build** | one author per task, all at once (at most 8) | **Yes** | `forge/packs/core/personas/code.md` | code + the task's `notes.md` (Plan, Code handoff, Self-check) |
| **B Land** | main, each branch in turn | — | — | the working branch, local commits. **Never push** |
| **C End review** — `standard`, `governed` | the reviewers, in one message | **Yes, one each** | `forge/packs/core/personas/lenses/light-tester.md` · `forge/packs/core/personas/lenses/adversary.md` · `forge/packs/core/personas/lenses/whole-change.md` (two tasks or more) · on a screen `forge/packs/core/personas/lenses/flow.md` + `forge/packs/core/personas/lenses/qa-ux.md` · `governed`: the lenses `quality.md` picks (Quality checklist, on main) | reply → main appends `## End review` to each task's `review.md` |
| **D Mend** | the author of the part, resumed | author: No | `forge/packs/core/personas/code-fix-round.md` | `### Mend` in the author's `notes.md`; main writes `## Mend` in `review.md` |
| **E Close** | main, per task | No | `forge/packs/core/skills/forge-pilot/scrum-worker.md` | the archive file, the entry in the sweep queue, one commit |

`forge/project.md` has `board.artifact` → publish the board as `rules/board.md` says; record each spawn and return (`board.mjs log`).  
Announce each spawn and task with its human title, task k/N of the package, and package p (p/M when >1 package): `Spawning agent: <Role> for Package p/M · Task k/N — <title>…`, and `🧩 Team: <n> authors — Package p/M · Tasks <k/N — title> · merge stop: <stop>`.  
**Model:** inherit parent chat — omit Task `model` unless a profile or the human says otherwise (`execution-contract.md` § Model inheritance).

## Inputs

- A task (`epics/planned/<feature>/<task-id>/task.md`, or *loans/T02*) or a feature, and the gate **Go** — invoking `/forge-pilot` on a planned task **is** that message. Agents never grant themselves Go.
- A task found `in_progress` and named by the human is taken up by a fresh author from its `notes.md`.
- Optional ceremony word: `min` | `normal` | `strict`.
- Read now: `forge/project.md`, each `task.md`, `execution-contract.md` § Ceremony. Then `node forge/packs/core/tools/backlog.mjs check`: put right what it lists before a run starts on top of it — never by closing a landed task of the run you resume before its end review. Later: `scrum-worker.md` at close, `depends-on.md` for a queue, `forge/packs/core/rules/asking.md` before a question. Main reads no product code.

Stop if `forge/project.md` is missing, there is no Go, or `task.md` has no Goal + acceptance criteria: it is not detailed — `backlog.mjs check` says how to plan it or move it to ideas; never fill it yourself to get past this. A dependency still open (`backlog.mjs next` lists the task under *waiting*) → stop and say what it waits for.

## Ceremony

Rule and the three levels: `execution-contract.md` § Ceremony. At `governed` the Go before the build is `/forge` § Gate; `/forge-pilot` on a planned task is that Go.  
Resolve: human word → task meta → `profiles.ceremony_default` → **auto**. Announce `🧩 Ceremony (auto): <level> — <why>`, what is skipped, and how to change it (“more” / “less”). Write `ceremony` + `ceremony_reason` in `task.md`, set `status: in_progress` (once the build starts nobody rewrites, removes or marks `not built` an acceptance criterion — one that turns out wrong is reported, not edited).  
**Raise it when the evidence says so** (`execution-contract.md` § Raising it during the run; a reviewer's `needs a code review` too). One line to the human, appended to `ceremony_reason`. Never lower it after a problem.

## The run

### A. Build
Commit what planning left uncommitted (`epics/planned/<feature>/`, new files of `epics/ideas/`) and note the commit (`BASE`): a worktree starts from it.  
`node forge/packs/core/tools/backlog.mjs next` lists the ready tasks, each with `can run together with` (`wide`: all at once, `depends-on.md` rule 2b). A task that runs alone and provides what the others read is built **first** and landed (`depends-on.md` rule 2): main sets `status: done` in its `task.md` and commits, and the readers, written `depends_on: [<provider>@landed]`, are then listed by `next`. Its handoff without an `exposes:` line is not done (ask once); main copies that line into the `## Shared shapes` of the tasks that read from it — only that section — commits the edit, and starts them from that commit, the rest after.  
Several tasks: announce `🧩 Team:`, spawn **one author for each, in one message** (in waves of `profiles.agents_at_once` when set), each in a worktree main makes first — one task too (no team line), so the tree holds no uncommitted work while an author builds: the host's own option for a sub-agent in a worktree, else `git worktree add` outside the working tree, on a branch named after the task, from `BASE`; main removes it once its branch is landed. Neither works: the author works in the tree, one after another, main commits. Give each its `task.md`, its `notes.md`, `forge/packs/core/personas/code.md`, the working branch with `BASE`, the path to work in — and this sentence, word for word: `Read every file of your task's § Load before your first edit, and open your handoff with "read: … · not read: … — why".` It commits in its worktree and returns its branch name, § Self-check filled — none, not done.  
**Worktree & test hygiene:** detect CPU cores (`nproc` / `os.availableParallelism()`) and cap test/browser `--workers` to available CPUs; before commit and at worktree exit, remove any temporary symlinks (such as `node_modules`) and stop any local test/dev server started by the worktree (e.g. dedicated `E2E_PORT`) so overnight runs leak no orphaned servers.  
**Subagent drift watch:** if a running subagent exceeds **> 25 min** without finishing or repeats the same test command **> 2 times**, main inspects its log/transcript and sends a corrective nudge (e.g. lower `--workers`, stop retrying timed-out suites, kill orphaned port processes) instead of waiting 60 min on a timeout loop.  
**A question:** one the plan, the task or the code answers → **main** answers it (it made the plan). One only the owner can answer is written in the task's `## For the owner` and the author builds the safe side meanwhile: **the build never waits for a human**, except on `governed`. The tasks are already detailed: no stop to plan between two.

### B. Land
**An author the host cut** (quota, crash): first commit what its worktree holds on its branch (`wip: cut`), then resume it or spawn a fresh author there.

**Main lands each branch in turn** on the working branch (merge; never call that branch "main"). A conflict goes back **once** to the author that landed second, resumed with both sides. Never push. *Backlog picked up* in a handoff → a commit of its own after the tasks' (`chore(backlog): C-12, C-15`). When all landed, main notes `HEAD`, ensures no temporary worktree symlink or orphaned test server remains, and schedules the whole suites per `execution-contract.md` § Pilot budget (once per wave — if heavy suites take >30 s on this machine, run fast contracts now while reviewers start and run heavy full suites once at the final post-mend / pre-close gate, never 3–4× in a row). **Nothing lands while a check runs**: a branch that arrives waits for its end. A red goes back as the contract says. Then:  
`node forge/packs/core/tools/review-package.mjs --base <BASE> --head <HEAD> --out epics/planned/<feature>/evidence/review-run.diff` — the whole run in one file; a single task: `<task folder>/evidence/review-run.diff`.

### C. End review
`lite` → none. Otherwise **one message, all the reviewers at once** (waves of `profiles.agents_at_once` when set), each given the package path, the `task.md` of every task, and its lens file — the seams reviewer also each task's `notes.md`, for the follow-ups the authors named; nothing else:
- the request (`forge/packs/core/personas/lenses/light-tester.md`) and real life (`forge/packs/core/personas/lenses/adversary.md`) — always; the seams (`forge/packs/core/personas/lenses/whole-change.md`) — two tasks or more;
- a screen created or changed → the flow tester and the UI reviewer too, in the running app. **One app, one owner:** main starts it once (`commands.dev`), tells them it runs at `commands.url` and is shared, that each creates its own records and starts or stops nothing; main stops it when all returned. The UI reviewer saves its screenshots under `evidence/qa/` of the task folder;
- a migration or server permission change → the security lens joins on `inherit` (`forge/packs/core/personas/lenses/security.md` § On a real database); a concurrency/sync or money/calc core runs `adversary` (+ `governed` `correctness`) on `inherit` too;
- an author's handoff says `not read:` a stack rule → `forge/packs/core/personas/lenses/architecture.md` joins, whatever the level; the probe gate not run on a changed screen → the UI reviewer is told. No `read / not read` line → the handoff is not done. A reviewer writing `needs a code review: <what>` → one Review (`personas/review.md`) on that.

Main appends each reply to each task's `review.md` under `## End review`: the findings addressed to that task's part, a seam finding to both. Authors never edit `review.md`. Never soften a finding.

### D. Mend — once
Each finding goes **once** to the author of that part (main writes `## Mend` in its `review.md` after: what each became): **resume the Code agent** of phase A with the findings as written and `forge/packs/core/personas/code-fix-round.md` (a fresh Code agent only when the host cannot resume, or the author says its memory is lost), in its worktree. Authors of different parts mend at once. What is mended, what is not, a decision nobody took, a `disputed:`: `execution-contract.md` § Multi-agent, The mend (`could not verify`: § Raising). A renamed `exposes:` name goes in the author's `### Mend`, and main copies it again. Main lands each mend like the first landing, then runs the heavy whole suites **once** as the wave's final verification (§ B for a red; skip if already green at landing with no mend).  
**Nothing is judged again** — except a large or critical mend, read once, and at `governed` the one re-check (`execution-contract.md` § Multi-agent, The mend). No second wave: what is still open goes to the human with the evidence. A finding marked `pre-existing` is mended like the rest. A red check is never one: it is repaired, or named in the report's first line.

### E. Close on main
Each task, once its last gate passed (the Self-check at `lite`, the mends otherwise) or a human override is noted in `notes.md`: `scrum-worker.md`, which ends with **one command**, `backlog.mjs close` (add `--keep-package` when more waves remain in the package; close the package later with `backlog.mjs close-package <feature>`). It does all of the close or none of it. `--mode` is the command the human ran: `forge` through `/forge`, `pilot` for `/forge-pilot`.

### F. Report
**It opens with the owner's list** (`forge/packs/core/rules/artefacts.md`): first *decided for you*, then *for you to decide* — each: the situation → what the code does today → what is recommended → the word that undoes it. Kept at close: `--decision`, `--idea "Decide: …"`. Then, short: what shipped (`Package p/M · Task k/N — <title>`) and the commits · the team and the reviewers · checks actually run with their result · what was skipped or not verified · follow-ups · **Merge stop:** state the referenced `merge_stop` (from `feature.md`, default: end of package) and **stop for the human to review & merge** when reached · **Next:** one line. A correction noted at close: `1 correction noted — n waiting, m ready: /forge-improve`.  
Never report PASS on something not run or not reviewed.

## Anti-goals

- Pasting rules, diffs or test logs into prompts or chat — pass paths

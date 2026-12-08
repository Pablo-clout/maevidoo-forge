# Skill: the close (run on main at the end of every task)

Used by `/forge`, `/forge-pilot` and `/forge-debug`: **whatever the command, a task ends the same way** — one command closes it, all of it or nothing (a failed one stays open and says why). Main runs this after the last gate of the run passed (the mends after the end review, or the author's Self-check at `lite`) **and** the code is committed locally. **Do not spawn** a Scrum Task.  
Load `forge/packs/core/personas/scrum.md`. You do not write product code. Rule: `forge/packs/core/rules/artefacts.md` § Close-out.

Nothing here is moved, deleted or indexed by hand: `backlog.mjs close` does it. The two files written by hand (steps 2 and 3) come **before** it, so that its commit carries them.

## 1. Gather — from the task's `notes.md`, `review.md` and the run

- **The sentence**: what shipped, in one sentence a human reads in a list (160 characters at most).
- **The decisions** — three at most: the ones that still matter to whoever touches this code next, and what was rejected and why. The rest is in the code and in git.
- **The follow-ups**: every unresolved Medium / Low finding and every open end (a finding tagged `loading gap: <file>` is one), each an idea — a title. Nothing that is still to do stays in the archive.
- **Who reviewed it** (`execution-contract.md` § Pilot budget: `lite` → `no` · `standard` without a screen → `review` · `standard` with a screen → `testers` · `governed` → `full`; `light` only in what is already archived), the command that ran, and **what to check in particular**: the acceptance criteria in a few words, the assumptions made without asking, what the author or a judge could not verify — they disappear with the task folder. The task changed a flow that a scenario of `docs/regression.md` walks → add `regression: R-<n> to re-record` there; never edit the scenario's words here.
- **What the human corrected** during this task (step 2).
- **Vision and map:** did this task change what `docs/vision.md` says, or add, change or remove a workflow of `docs/features.md`? A decision that binds the future belongs there or in `docs/lessons.md`, not in the archive. Do not edit those files here: return the disagreement to main with its evidence; main asks the human as the last thing of the task (`forge/packs/core/rules/product-docs.md` § 2 and § 3).

## 2. Note what was corrected

One line each, with the tool (`forge/packs/core/rules/lessons.md` § 1): what the human corrected or refused during this task, in their words, and a judge's finding that an earlier task was already failed for.

`node forge/packs/core/tools/lessons.mjs note --did "…" --wanted "…" [--words "…"] --task <feature>/<task-id> [--area <name>] [--standing]`

Nothing was corrected → note nothing. Never write a lesson here: that is `/forge-improve`, with the human.

## 3. Write the context in `epics/_next-task-prompt.md`

One paragraph, from template `forge/packs/core/templates/next-task-prompt.md`: what was just completed, and what the next session should know that no file says. Never what is next: `backlog.mjs next` says it.

## 4. Close — one command

```bash
node forge/packs/core/tools/backlog.mjs close <feature>/<task-id> --shipped "<the sentence>" \
     [--decision "<decision — why>"]… [--idea "<title of a follow-up — `Bug: …` for a defect seen and not fixed>"]… \
     --mode forge|pilot|debug --judged no|testers|review|full --check "<what to check in particular>" [--keep-package]
```

It writes `epics/archive/<year>/<feature>--<task-id>.md`, files each idea in `epics/ideas/` under the task's feature, adds the task's entry to the sweep queue (`epics/to-sweep/<feature>--<task-id>.md`), removes the task folder (the feature folder too when no task is left in it, unless `--keep-package` is passed for a multi-wave package — closed later via `backlog.mjs close-package <feature>`) and makes one commit of exactly those paths, with what steps 2 and 3 wrote: `<the sentence> [<feature>/<task-id>]`, the decisions as its body. Report what it printed, including `deleted, never in git`, `deleted with an uncommitted edit` and `left uncommitted`.

- **Exit 2 — it refused, and changed nothing.** It says why and the way on: correct what it names and run it again. Never do by hand what it refused to do. Each criterion id needs its line of evidence in `notes.md` § Self-check; `--unmet "<why>"` only when the human said, in this session, to close it as it is — with no human there the run has failed and closes nothing.
- **Exit 1 — it failed, and has undone itself**: git did not take the commit (a hook of the project). Report the message; the human settles it, then run it again. A rule of the project on commit messages refuses the subject → close with `--no-commit`, then commit the paths it lists under a subject the project accepts, keeping `[<feature>/<task-id>]` in it.
- Where git ignores `epics/` it commits nothing and says so: the archive file is what remains.
- The harness asks for lines at the end of every commit message (attribution, a session link): add `--trailer "<line>"` for each.
- An entry of the queue to correct later (who judged it, the text): `node forge/packs/core/tools/sweep-queue.mjs edit --task <feature>/<task-id> …` — never by hand.

## 5. Announce

`Closed <feature>/<task-id> — archived, queued for the sweep, task folder removed, commit <sha>.` Then **Next:** what `backlog.mjs next` now says.

Do not push. Do not edit `forge/packs/` unless the task *is* a Forge framework change and its DoD says so.

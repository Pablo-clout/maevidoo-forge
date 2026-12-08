# Skill: /forge-debug

**Purpose:** Reproduce → root-cause → **minimal** fix → verify. Not a feature factory.  
Standalone only: `/forge-pilot` has no debug hop. What an end review leaves open goes to the human with its evidence, and a defect nobody can fix that way is a bug task for this command.

## Inputs

- Bug description, logs, failing test, screenshot notes
- Optional: suspected paths
- Optional ceremony override: `strict` when the bug is UI-visual and needs qa-ux rigor
- Read: `forge/constitution.md`, `forge/project.md`, `forge/packs/core/rules/execution-contract.md`, `forge/packs/core/rules/shell-commands.md`, `epics/_next-task-prompt.md` if present; `node forge/packs/core/tools/backlog.mjs check` (put right what it lists, as it says, before working on top of it); what built the thing, when a doubt calls for it: `node forge/packs/core/tools/backlog.mjs archive --feature <feature>`, then `backlog.mjs show <feature>/<task-id>`  
- Create/update a short bug `task.md` + `notes.md` when opening a bug folder (§ 1)

## Ceremony

Default **lite** unless the bug spans many modules → **standard**.  
UI-visual bug (screenshot mismatch, layout) → at least **standard**; honor human `strict`.  
**The fix touches authentication or permissions, money, personal data, a migration or another operation that cannot be undone, or a public API contract → `governed`**, exactly as for any task (`forge/packs/core/rules/execution-contract.md`): stop and ask **Go** through the host's question tool before the fix is written, then the Review and the lenses its signals match (security, architecture) review it. That it is "only a bug fix" changes nothing: a fix to an access rule is a change to an access rule. An earlier "yes" from the human about something else is not this Go.  
The level can only be known once the cause is known: decide it again after § 2, and raise it then if the fix turned out to reach one of these.  
Record it for the board too (`forge/packs/core/rules/board.md`: a `note` with the level, then each agent's start and return).  
**Announce it before the first edit**, as `/forge-pilot` does: `🧩 Ceremony: <level> — <why>`, who will review the fix (nobody · testers · Review · which lenses), and what is skipped. The human corrects a wrong level in one word; a level nobody saw cannot be corrected.  
Clarify: at most **one** round of 2–5 questions if repro is unclear — via the host's question tool (`forge/packs/core/rules/asking.md`).

**Product lenses:** always **skip** (`product_class: micro`) for pure debug — unless fixing user-facing copy/AC (then follow `forge/packs/core/rules/product-lenses.md`).

## Procedure

**This file is the procedure — read it at the start of every bug**, and again when the conversation was summarised since you last read it. A procedure followed from memory keeps its gestures and loses its gates. Never write that a fix was done with `/forge-debug` when this file was not followed: say what was done instead.

### 1. Reproduce

- Capture failing command / test / steps in `epics/planned/<feature>/<bug-id>/notes.md` § Debug  
  (create the bug task folder if none exists: `epics/planned/<feature>/<bug-id>/`, under the feature the bug belongs to, with a short `task.md` — `status: in_progress`, `type: bug`, and its acceptance criterion: what was reproduced no longer happens — `forge/packs/core/rules/artefacts.md` § Epics layout. **Name that path** when you announce the level: a `task.md` anywhere else is read by nothing — `backlog.mjs list` does not show it, and `backlog.mjs check` reports it as misplaced)
- If cannot reproduce, stop and ask for missing evidence
- **A defect someone read in the code is a hypothesis until it has been seen.** A judge's finding, a reviewer's remark, a code sweep entry: reproduce it like any other report before fixing it

### 2. Root cause (before patching)

Write the hypothesis in `notes.md` § Debug (root cause).  
Prefer subagent for search. **Forbidden:** random multi-file “try fixes” without a written cause.

### 3. Minimal fix

- Change only what the root cause requires. A remark a judge makes on the way ("this should also reload for the other roles", "a lock would be safer") is a **follow-up** — an idea, given to the close (§ 6) — not more work for this fix
- Prefer a failing test first when feasible (pack/testing norms)
- If UI+refs: follow visual loop in `forge/packs/core/personas/code.md` / `forge/packs/visual-qa/rules/visual-qa.md`
- Commit the fix locally once it is verified (§ 4), before the close — as every command does; never push

### 4. Verify

- Re-run the failing check; record the result in `notes.md` § Debug (verify)
- While looking for the cause and trying a fix: only the tests that cover the code in question (`areas.test` of its area when `forge/project.md` has `areas`). **The project's full checks run once, at the end**, by you (no main follows: `execution-contract.md` § Pilot budget), when the failing check passes — in the background, while you write the notes. 
- If still failing: new hypothesis (do not repeat the same patch). Max **3** fix attempts, then stop for human. **Stop means stop**: taking back what attempt 3 added, however safe it looks, is a fourth move — it is the human's to order

### 5. Self-check

Short checklist in `notes.md` § Self-check (DoD of the bug) — one line of evidence per criterion id when the bug task has ids: the close asks for each.  
Do **not** claim full `/forge-review` unless user asks — suggest `/forge-review` after non-trivial fixes.

### 6. Close — always
Follow the close (`forge/packs/core/skills/forge-pilot/scrum-worker.md`) on the bug task — one command, `backlog.mjs close`, given here: `--shipped` what is fixed, `--decision "<root cause — why this fix>"`, `--mode debug`, `--check "<the flow to walk again>"`.

`--judged` says **who really judged it**: `no` when only its author checked it (the usual case at `lite`: the next sweep re-walks the flow and its neighbours), `testers`, `review` or `full` when those ran. An entry left at `no` after a Review sends the sweep to re-test it first, for nothing; to correct one afterwards: `node forge/packs/core/tools/sweep-queue.mjs edit --task <feature>/<bug-id> --judged …`, never by hand. Order, as everywhere: the fix committed, then the close.

## Anti-goals

- No bug task folder, notes or scratch file left behind after the fix — one kept on purpose (a measurement, captures, questions for the human) is named in the final message with its reason
- No fix to rights, money, personal data or a migration without the human's Go
- No drive-by features
- No push
- No unbounded retry loops
- No `min` to skip visual evidence on UI-visual bugs

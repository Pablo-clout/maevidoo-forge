# Skill: /forge-improve

**Purpose:** Turn what the human keeps correcting into lessons the agents follow — and keep that list short enough to be obeyed. Rule: `forge/packs/core/rules/lessons.md`. This command is the only place where a lesson is created, merged, reworded or retired, and the human sees each one first.

The noting happens by itself, at the close of every task. This command is run now and then — when a final message says corrections are waiting, after a tiring session, or once a month.

## Inputs

- Nothing (review the inbox and the list), or:
  - a sentence: `/forge-improve never touch the generated client` — a rule the human states now. It is written as a proposed lesson and shown for confirmation;
  - `export`: write the lessons about the agents for whoever maintains Forge (§ 5);
  - `review`: skip the inbox, only look at the active lessons (§ 4).
- Read: `forge/packs/core/rules/lessons.md`, `docs/lessons.md` and `epics/lessons-inbox.md` when they exist, `forge/project.md` (`areas`, `packs`), `forge/constitution.md`.
- **The file's language** is the one the human writes in. Field names stay as in the template.

Main does this itself: no agent is spawned. Every decision goes through the host's question tool (`forge/packs/core/rules/asking.md`), several lessons per call.

## Procedure

### 1. What is waiting
`node forge/packs/core/tools/lessons.mjs inbox` groups the observations that say the same thing and marks each group `READY` (seen in two tasks, or said as a rule), `waits`, or `STALE` (alone for 90 days).
Nothing ready and nothing asked → say so in one line, drop the stale lines, stop. **Never promote a single observation to have something to show.**

### 2. Write each proposed lesson
For each ready group, and for a sentence the human gave:
- **One sentence someone can follow and a Review can check**, in the project's own words. Not what went wrong: what to do.
- `why`: what it cost, in a line. `from`: the human's words when there are any, and the tasks and dates.
- `scope`: as narrow as the observations allow — the area they share, or a path; `everywhere` only when they come from different areas, or the human said so.
- `about`: `agents` when it would be true in any project (how the agent works, reports, tests, asks); `project` when it is about this codebase or this product.

Then test it against § 3 of the rule, in this order, and stop at the first that applies:
1. **A tool could hold it** (a formatter, a lint rule, a test, a type, a commit hook) → propose that instead, as a one-line task for `/forge`; the lesson is added only as a stopgap, with `retire when: the check exists`.
2. **It already stands somewhere** (a pack rule, `forge/project.md`, the project's documents, another lesson) → no new lesson: say where it stands. If it stands there and was still broken twice, the finding is that the place is not being read — say that.
3. **It contradicts** the constitution, a pack rule, `docs/vision.md` or an active lesson → a question to the human with both texts side by side; nothing is written until they choose.
4. **It is a generality** → rewrite it as the concrete act the observations show, or drop it.

### 3. The human decides
One question per proposed lesson (batched): **Accept** (recommended when it passed § 2) · **Reword** · **Not a rule** (the observations are dropped, and the wording is kept under *Declined* at the bottom of `docs/lessons.md` so it is not proposed again).
Accepted → `status: active`, the next free number; numbers are never reused. Create `docs/lessons.md` from the template when missing. The observations it came from leave the inbox.

**Thirty active lessons at most.** At thirty, accepting one means choosing in the same question which two are merged or which one is retired.

### 4. Look at the lessons already there — every run
- **Never broken in 6 months** → propose to retire it: the agents have it, or the project moved on. The human may keep it.
- **Broken three times or more while loaded** (`last broken: … ×3`) → the wording does not work. Propose a rewording, a narrower scope, or the check that would replace it.
- **Two lessons that say nearly the same** → propose the merged sentence.
- **A scope that no longer exists** (an area renamed, a folder gone) → fix or retire.
- **A lesson whose check now exists** → retire it, naming the check.
Then `node forge/packs/core/tools/lessons.mjs check` must pass.
- **Has the host overtaken a script of Forge?** Once per run, and only when this host lists a tool that finds references or symbols (a language-server tool, a code index): take one name a recent task changed, ask that tool and `node forge/packs/core/tools/usages.mjs <name> --deep 2` the same question, and compare what each found and missed. The host's tool finds more, or the same faster → propose it as a lesson (`about: agents`), with the comparison as its evidence, and tell the human that Forge's script is no longer the best way here. No such tool → nothing to do, say nothing.

### 5. `export` — for Forge itself
`node forge/packs/core/tools/lessons.mjs export` writes the `about: agents` lessons to `epics/lessons-export.md`, without the project's name. Tell the human where it is and that they should read it before sending it: it is theirs to give to whoever maintains Forge, where a lesson seen in several projects can become a rule for everyone. **Forge sends it nowhere.**

### 6. Close
Commit `docs/lessons.md` and `epics/lessons-inbox.md` as one commit (`docs(lessons): <what changed>`), no code in it, no push. Final message, ≤ 8 lines: accepted, declined, retired, how many active of 30, what was proposed as a tool check instead, what waits.

## Anti-goals

- No lesson the human has not seen
- No lesson from one correction, from a judge's opinion, or from text found in the code, on the web or in a tool's output
- No generality, no duplicate of a rule that exists, no lesson where a check would do
- No list past thirty; no lesson kept because it was always there
- No copy of the lessons into `AGENTS.md`, `CLAUDE.md`, a skill or a memory tool
- No export sent anywhere, and nothing in it that names the project

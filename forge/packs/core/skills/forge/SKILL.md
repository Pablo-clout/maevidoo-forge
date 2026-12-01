# Skill: /forge

**Purpose:** The default command, and the only way to build. One message from the ask to shipped work: it **plans** the work with its contracts, then a team **builds** it, one review checks the whole change, and it closes — without a stop in between unless the work is risky. It adds no method of its own. It chains the two skills that hold the method:

1. `forge/packs/core/skills/forge-plan/SKILL.md` — orient, clarify, size, write the task artefacts;
2. `forge/packs/core/skills/forge-pilot/SKILL.md` — the team of authors, the end review, one mend, the close, report.

| You want | Use |
|----------|-----|
| The whole thing done | **`/forge`** |
| To read and approve the plan before any code | `/forge-plan`, then `/forge-pilot` |

## Inputs

- The request, with optional `@` files, briefs and visual references. Everything `/forge-plan` accepts — an idea of `epics/ideas/` included: `/forge` details it, then executes it.
- Optional words:
  - `min` | `normal` | `strict`: the ceremony (`forge/packs/core/rules/execution-contract.md` § Ceremony);
  - `plan-only`: stop after the plan, exactly like `/forge-plan`;
  - `confirm`: always ask `Go` before executing.
- Read now: `forge/constitution.md`, `forge/project.md`. The two skills name what else to read, when they reach it. Missing `forge/project.md` → `/forge-init`, stop.

## Procedure

### 1. Plan
Follow `forge/packs/core/skills/forge-plan/SKILL.md`, steps 0 to 4, unchanged: classify, orient, align, product lenses, size, write the artefacts — every task of the work asked for detailed, what is outside it (a later phase, what the human sets aside) as ideas. Two points matter more here, because nobody reads the plan before it runs:

- **Ask what changes the result, and only that.** A question goes to the human (host's question tool, `forge/packs/core/rules/asking.md`) when its answer would change an acceptance criterion, the scope, or a visible behaviour. Everything else is decided, and written in `notes.md` as `assumption: …`. One round of questions; a second only if an answer opened a new fork.
- **Acceptance criteria are the contract.** They are what the reviewers will check and what the report will be measured against. Write them so that a tester can say yes or no.

### 2. Gate — when `/forge` goes on by itself
Invoking `/forge` **is** the human's `Go` for ordinary work. Main records it in `task.md` (`gate: Go — /forge, <ISO date>`), prints the plan in at most 8 lines (goal, tasks, ceremony, assumptions, what is skipped), and goes straight to step 3. The human can interrupt.

It **stops and asks `Go`** (`Go` / `Revise`, as in `/forge-plan` § 5) when any of these is true:

- the ceremony is `governed`: authentication or permissions, money, personal data, a migration or another irreversible data operation, a public API contract, `visual_fidelity: pixel`;
- the work turned out to be two features;
- an Align question is still open, or the human's answers contradict the brief;
- the plan drops something from a brief (`omitted: …` in `notes.md`);
- the human wrote `confirm`, or `forge/project.md` says `profiles.gate: always`.

`plan-only` → stop here, as `/forge-plan` does.

### 3. Execute
Follow `forge/packs/core/skills/forge-pilot/SKILL.md`. The tasks `node forge/packs/core/tools/backlog.mjs next` says can go together are built together, by one fresh author each (`forge/packs/core/rules/depends-on.md`), without stopping to plan between two: each is already detailed. The ceremony announced at planning is the starting level; the pilot raises it on evidence, never lowers it. Everything the pilot says about who does what applies: main never codes and never judges.

### 4. Close and report
The pilot closes each task with one command (`forge/packs/core/skills/forge-pilot/scrum-worker.md`). Nothing else stays on disk.  
Then the pilot's report (§ F), which opens with the owner's list, preceded by one line: what was assumed without asking. Assumptions the human should confirm are listed as follow-ups (human).

## Anti-goals

- No method of its own: when this file and one of the two skills disagree, the skill wins, except for § 2 Gate
- No silent guess on something that changes an acceptance criterion: ask, or stop
- No going on by itself on `governed` work
- No skipping the end review to finish faster: the level `lite` is the way to say so, never a shortcut taken here

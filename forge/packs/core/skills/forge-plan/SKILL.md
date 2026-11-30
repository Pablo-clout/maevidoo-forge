# Skill: /forge-plan

**Purpose:** Gated task **plan** only — no implementation. Use it on its own when you want to read and approve the plan before any code is written (`/forge-pilot` executes it later). `/forge` runs this same planning and then executes without stopping.

## Orient — on main when the area is small, in its own agent when it is not

Before planning, someone must know where the work lives and what can be reused (`forge/packs/core/personas/orient.md`).

- **Small or known area — main does it, no spawn.** The request names the files or the screen, about ten file reads are enough, and any brief fits on a page. Read them, fill `notes.md` § Orient briefly, go on. A separate agent here costs more than it saves.
- **Large or unknown area — its own agent.** A repo you do not know, several modules, long briefs or design references to compare with the code: spawn Orient (`Spawning agent: Orient…`) so file contents stay out of the planning context and only the map comes back. Started on main and passed ten reads without a clear picture? Stop and spawn it.
- **Nothing to orient:** a typo or a one-file fix at a given path — record `orient: skipped (path-scoped)`.

**Model:** inherit parent chat — omit Task `model` unless `forge/project.md` `profiles.subagent_model` or the human overrides (`execution-contract.md` § Model inheritance). `/forge-init` stays on main.

## Inputs

- Request + optional Jira/`@` files — or **an idea**: a file of `epics/ideas/`, detailed into a task (§ 4) — or a task `check` calls not detailed: its criteria are written in place, name, notes and status kept  
- Attached/`@` brief `.md` files = **briefs** → `forge/packs/core/rules/brief-fidelity.md` applies (read them fully; artefacts must not thin them)  
- Ceremony override: `min` | `normal` | `strict` — `forge/packs/core/rules/execution-contract.md`  
- Read: `forge/constitution.md`, `forge/project.md`, `execution-contract.md`, `forge/packs/core/rules/artefacts.md`, `epics/_next-task-prompt.md` and `epics/memory.md` (the project's conventions) if present; `node forge/packs/core/tools/backlog.mjs check` (put right what it lists, as it says, before planning on top of it); the lessons in scope when `docs/lessons.md` exists (`node forge/packs/core/tools/lessons.mjs list --area …`, never the whole file); the file of `docs/code-ledger/` for each area the task touches, when present (never the others): say in the plan whether the task fixes a known weakness or goes around it. Closed work is read only when the request builds on it (`orient.md`: `backlog.mjs archive --feature <feature>`)  
Missing `project.md` → `/forge-init`, stop.

## Ceremony

Main chooses the level per `execution-contract.md` § Ceremony — by default **auto**: risk of the task × `profiles.worker_tier`. Announce `🧩 Ceremony (auto): <level> — <why>` once, with what is skipped; write `ceremony` + `ceremony_reason` in `task.md`. Planning effort follows the level:

| Canon | Orient | Clarify | delta-spec |
|-------|--------|---------|------------|
| lite | on main, or skipped | 0–1 | no |
| standard | on main; agent when the area is large | 1–2 | no |
| governed | agent | ≤2 (3 if blocked) | when multi-module |

Visual references ⇒ never `lite` (`execution-contract.md` § Downgrade guard). The level chosen here is a starting point: `/forge-pilot` raises it when the run shows a problem.

**Meta rewrite (forbidden):** replacing the human's ask with a generated "improved" prompt and planning from that summary. Quote the ask in `task.md` Goal; resolve gaps via Align questions — never by rewriting.

## Procedure

### 0. Classify
One line: `type` + `ceremony`. Look for the same work already in the backlog — `node forge/packs/core/tools/backlog.mjs list`, once (a task that already says it: that one), and `backlog.mjs ideas` (an idea that says it: plan it — § 4). If ceremony changes later (e.g. refs appear at Align), re-announce `🧩 Ceremony:` — the value written in `task.md` meta is the binding one.

### 1. Orient
Read `docs/vision.md` first, when it exists. A request that goes against it (a feature it rules out, an architectural rule it would break, a direction it contradicts) is not planned in silence: say what conflicts and ask, through the question tool, whether the vision should change or the request (`forge/packs/core/rules/product-docs.md` § 1).  
**The request is a correction** (fix, repair, "does not work"): before any criterion, the state of things. Reproduce the defect and find its cause, as `forge/packs/core/skills/forge-debug/SKILL.md` §§ 1–2 do — or, when the request names a zone and no defect, read that zone against `forge/packs/core/personas/review-checklist.md`. Write what you ran and what you saw in `notes.md` § Orient, as facts. The plan lists what those facts show and nothing of your own; what the look finds outside the request is a noted bug (`rules/artefacts.md` § Bugs noted), not scope.

Pick the task's name — its feature and its id, *loans/T02* (letters, digits, `. _ -`) — and create its folder `epics/planned/<feature>/<task-id>/` with `notes.md` from `templates/notes.md` (title filled). On main: fill § Orient yourself (locations, what to reuse, **the existing flows on the screen or module the task touches**, open questions). With an agent: give it the request **verbatim**, the `notes.md` path and every brief / visual-ref path; it fills § Orient and returns the path + a ≤15-line digest. The open questions feed step 3.  
Briefs provided → Orient **reads the briefs** (not only the code repo) and lists them under Locations; note the app `code_root` if the target is a subfolder.

### 2. Ground
Optional second Task → `notes.md` § Ground, **only when Orient reports types, APIs or tests it could not verify** (large or unfamiliar code). On a small or well-mapped area Orient's section is enough — do not spawn Ground by habit.

### 3. Align
2–5 questions through the host's question tool (`forge/packs/core/rules/asking.md` — recommendation first, one decision each; chat A/B/C only as fallback). Wait. Max 2 rounds (3 governed). UI + mockup → set `visual_fidelity` (`forge/packs/visual-qa/rules/visual-qa.md`); auto-upgrade ceremony when refs.  
Multi-proposal pick → **SSOT lock** (`visual-qa.md` § SSOT lock): split `ssot/` vs `dna/`, README links each accepted file, `visual_refs` = those file paths. Non-picks are closed, not open alternatives.

### 3b. Product lenses
`forge/packs/core/rules/product-lenses.md` — never ask. Record class + load-trace in task `notes.md` § Product lenses.

### 3c. Size the work
`forge/packs/core/rules/task-sizing.md` — **default one task**: small work is one. Work that several authors can build at once is cut along **parts of the code that do not overlap**, each task a slice with its own AC that one fresh author builds in one pass; never by activity (code / tests / QA / docs) or by layer for its own sake. Merge test: would two authors edit the same files? would a task lack a criterion of its own? More than 8 tasks → ask the human whether it is two features.
**Together is read from `areas`, in every project** (`backlog.mjs next`: `can run together with`). A plan of several tasks gives each its `areas` — with no area map, one word for the part of the files it owns, `shared:<part>` (`shared:db`, `shared:app`) when it edits a part of the shared code another task also edits — two different parts may go together; a bare `shared` is all of it and runs alone. **No `depends_on` between tasks built together**: what one needs from another goes in its `## Shared shapes`. `depends_on` only for what must be *closed* first: that task is a later wave.

**Every task of the work asked for is detailed** — its goal, its acceptance criteria, its § Load, its contracts (§ 4) — and the plan is shown once: `/forge-pilot` then builds them, together where `next` allows, without stopping to plan between two. **What is outside the work asked for** — a later phase, what the human sets aside — is an idea, a title and a few lines in `epics/ideas/`, with its feature and what it waits for:
**A request that names a result and a way to get it:** write them apart. The result is the acceptance criterion; the way goes in the task's Notes as `means: <the way> — because <why it was chosen>`. Never a criterion that pins the way (a wording to keep, a test that must stay unedited) beside one that asks the result.
**The request stays the reference:** its text and any document it points at go in § Load by path; your summary never replaces them, and never says "exactly". A criterion traces to a sentence of the request; what you add is an `assumption:`, never a criterion.

`node forge/packs/core/tools/backlog.mjs idea "<title>" [--text "…"] [--feature <feature>] [--depends <idea or task>,…] [--areas a,b]`

### 4. Plan artefacts
Templates under `forge/packs/core/templates/`; roles in `artefacts.md`. No code. **Goal** keeps user ask — **No Meta-style rewrite**.

**The plan carries the contracts.** For every task, before any code, write in `task.md`: `## Shared shapes` (the names, signatures and data shapes another task relies on), `## Touches` (where this task meets another: which one, what meets; in a plan of two tasks or more, one line `alone: <what the application already in service shows if this task ships without the others>` or `alone: nothing changes for a user`) and `## For the owner` (what only the owner can decide, and what the code does meanwhile). Empty is valid for one task that meets no other. In `feature.md` § Decisions & risks, write each decision that binds every task **with its scope** (`applies to: …`). 

| Artefact | Write when | Template |
|----------|------------|----------|
| `epics/planned/<feature>/<task-id>/task.md` (meta + Goal + AC + the three contract sections + DoD + **§ Load** + `visual_*` if UI) — planned from an idea: its feature, `areas` and `depends_on` are kept, and its file in `epics/ideas/` is deleted once this one is written; ideas that waited for it now wait for the task: correct their `depends_on` | **always**, for every task of the work asked for | `task.md` |
| task `notes.md` (Orient, lenses trace — the **Plan** section is written later by Code, not here) | **always** | `notes.md` |
| `epics/planned/<feature>/feature.md` (goal, scope, the feature's decisions; `epic: <name>` when it belongs to a larger theme — never a table of its tasks) | feature with ≥2 tasks — its decisions each with their scope; a single task has none, `task.md` is the hub | `feature.md` |
| a delta spec — a section `## Delta spec` of the task's `notes.md`, never a file of its own | governed **and** multi-module | `delta-spec.md` |
| `HOW_AGENTS_USE_THIS.md` (feature root) | governed + UI refs | `how-agents-use-this.md` |

Nothing else at planning time — no extra handoff, memory or task-list files, and no pointer to what is next: `backlog.mjs next` says it (`artefacts.md` § Epics layout). `review.md` appears at the first Review.

**The areas** — when `forge/project.md` has `areas`: name in `task.md` Meta → `areas` the area or areas the task works in (`forge/packs/core/rules/areas.md` § 3). More than one, or shared code, is a wider task: say why, and size it as such.  
**The loadout** (`forge/packs/core/rules/pack-loading.md`) — for every task: answer its three questions (which project, which code, which kind of work) from `forge/project.md`, the paths Orient listed and the request, and write the result in `task.md` § Load, within the ceremony's budget. Announce `🧩 Loaded: … — left out: …`. This is what each fresh author reads, and the main source of its quality; a task with a careless loadout gets generic code.

**Brief fidelity** (`rules/brief-fidelity.md`) — when briefs exist:
- `brief_source:` path(s) **mandatory** in feature meta + task meta
- Preserve: objective (faithful quote/paraphrase), detailed scope bullets, out of scope, skills, "done when" → AC/DoD, product refs (UX docs → `visual_refs`)
- Density floor: brief > ~15 useful lines ⇒ `feature.md` ≥ ~30 useful lines — a skeleton loses the Go gate
- Set `code_root` in feature meta when the app is a subfolder
- Dropped content → task `notes.md`: `omitted: <section> — <reason>`

**Link density** (`rules/link-density.md`) — governed UI or any `visual_refs`:
- `feature.md` = **hub**: linked SSOT files, brief(s), cold-start doc, the task that starts now
- More than one task (per `task-sizing.md`, or a human-stated split) → each is **complete** (Goal quote, AC table, its own `visual_refs` file list, depends_on, Gate), with no "Orient may adjust"
- Human pre-authored task files → confirm + gate only; **do not reinvent the split**
- Folder-only refs when SSOT files exist = density fail

### 4b. The plan is read before the code
A plan of two tasks or more, whatever the level: spawn **one fresh reader** (`profiles.reviewer_model` when set), given `feature.md`, the `task.md` of every task not started and `forge/packs/core/personas/lenses/adversary.md` — no code. It looks for four things: a decision nobody took, a decision without its scope (`applies to`), what one task expects of another that no `## Shared shapes` says (two tasks editing one file included), and a missing or wrong `alone:` line. Main corrects the plans before any of those tasks starts: the safe side written as a decision with its undo, or a line of `## For the owner`. It reads while the tasks already started build; it never holds them.  
Why (30 Nov 2026): on the bench a reader of the plan halved the honest uses stopped; on a real project 65 seconds found 16 points, two a certain conflict.

### 5. Gate
The planning files stay uncommitted: `/forge-pilot` commits them with its first commit.  
Ask **`Go`** through the host's question tool (`forge/packs/core/rules/asking.md`): `Go` / `Revise`, with task count + ceremony in the question. On Go: check the gate box + ISO date. Stop. Next: `/forge-pilot`.  
Called from `/forge`: that skill decides whether this question is asked (`forge/packs/core/skills/forge/SKILL.md` § Gate) — the rest of this step still applies.  
Before asking: run the link-density **review test** — from `feature.md`, the brief, the SSOT files and the task that starts now must be reachable by click alone.

## Anti-goals
- No coding / commits / push  
- No planning without knowing where the work lives; no Orient agent on an area ten reads cover  
- No full pack dumps into chat; no omitted notes  
- No Meta-style rewrite; no product-persona slash commands  
- No plan ignoring visual refs; no `lite`/`min` with visual refs  
- No skeletal artefacts from a rich brief (`brief-fidelity.md`)  
- No splitting by activity or layer; default one task (`task-sizing.md`)  
- No task planned without acceptance criteria; no table of tasks, no index, no list kept by hand  
- No folder-only refs when SSOT files exist; no reinventing a human-stated task split (`link-density.md`)

# Rule: execution contract

Single SSOT for ceremony, pilot budget, the end review, multi-agent orchestration, and severity. One method: plan with the contracts, a team of fresh authors builds, one review at the end.

## Ceremony

**Ceremony is chosen per task by the orchestrator, from the risk of the work and the strength of the worker model — and raised during the run when the evidence calls for it.** The human can always force a level or say “more” / “less”.

**Why this shape.** Measured 30 Nov 2026 (`docs/benchmarks/one-forge-2026-11-30.md`): a judge after each task took 35 min to 1 h 54 and left 11–12 errors of 34; a team with one review at the end, 8 to 22 min and 3 to 10. The plan and the decisions given to it are where the gaps were. A review at the end turns findings into questions for the owner; fix rounds bring rules nobody asked for. On screens: what still shipped broken was **flows nobody walked** and **looks nobody measured** — found by two testers in the running app, not by a second reader of the diff.

### The three levels

| Human says | Stored in `task.md` | What runs |
|------------|---------------------|-----------|
| **`min`** | `lite` | Plan (acceptance criteria) → build → the close. No end review. |
| **`normal`** | `standard` | Plan → build by the team → **the end review** (all reviewers at once) → **one mend** → the close. |
| **`strict`** | `governed` | `standard`, **plus the Go before the build, the lenses the signals match, and one fresh re-check** of the High and Critical findings and their fix. |

Two spellings each: the short word the human types and the word stored in files (either may be typed). No other aliases.

### Choosing the starting level (`auto`, the default)

Pick the **lowest** row that fits, then apply the worker rule.

| The task is… | Start at |
|--------------|----------|
| A typo, rename, comment, doc or config tweak — no behaviour change | `lite` |
| A behaviour change, a UI change, data stored or exchanged, an API change | `standard` |
| Authentication or permissions, money, personal-data handling, a migration or other irreversible data operation, `visual_fidelity: pixel`, a public API contract, a structural change under a stack pack (new domain, new library) | `governed` — with the matching lenses only |

**Worker rule** — `forge/project.md` → `profiles.worker_tier`:

- `strong` (a top-tier model writes the code): a *small* behaviour change (one module, tests green, no UI) may start at `lite`.
- `fast` (a cheaper or faster model writes the code) **or not set**: never below `standard` for a behaviour change.

### Screen rule — the probe always, the testers in the end review

| What the task does to the UI | What runs |
|------------------------------|-----------|
| Anything visible at all (even a label or a colour) | **Probe gate** — the author runs `forge/packs/visual-qa/tools/run-ui-probe.mjs` at each viewport: default state, after a rejected submit when there is a form, and with the longest valid input. High and Medium findings are fixed or justified in the handoff. No extra agent. |
| Creates or changes a screen: layout, a component, a form, a state, a flow | Probe gate **+ two more reviewers in the end review**, at once with the others: the **flow tester** (`flow` lens → `forge/packs/core/skills/forge-flow-test/SKILL.md`) walks every flow of the screen — the new ones and their neighbours, each field, failures, keyboard — and runs the tests of the screen; the **UI reviewer** (`qa-ux` lens → `forge/packs/core/skills/forge-ui-review/SKILL.md`) judges what the screen looks like. Neither repeats the other. |
| A cosmetic retouch (wording, a colour, an icon — no layout or behaviour change) | Probe gate only. |

### Raising it during the run (evidence, not habit)

| What happened | What main does |
|---------------|----------------|
| An author returns with red tests, a failed Self-check, or blocking questions | at least `standard` from here |
| A reviewer **could not verify** something (the app would not run, a security or structural doubt) | it is a finding with the evidence; stop for the human if the app cannot be run at all. The security lens that cannot build the database: `could not verify` is a High finding `for: human`, first on the owner's list; it is no defect to mend and holds neither the mend nor the close |
| A High or Critical lands in an area a lens owns (security, architecture) and the lens did not run | the mend is done as for any finding, and the report says the lens was not run — `strict` runs it |

Ceremony only goes up within a task. Main never lowers it to save tokens after a problem appeared.

### Saying what was decided

Announce once, with the reason and what is deliberately skipped — the human should be able to disagree in one word:

```text
🧩 Ceremony (auto): standard — screen change → end review: request, real life, flow test, UI review (“more” / “less”)
```

Persist in `task.md`: `ceremony: lite|standard|governed` and `ceremony_reason:` (one line). Record `ceremony_override: min|normal|strict` when the human forced it. A raise during the run is appended to `ceremony_reason`.

**Resolution (first match):** (1) explicit word in the human's message → (2) task meta → (3) `profiles.ceremony_default` when it names a level → (4) auto, as above.

### Downgrade guard

`visual_refs` non-empty, or UI files with fidelity ≠ `none` → never `lite`. A human `min` on such a task is refused with one line: `UI refs ⇒ normal minimum (min ignored)`.

Accepted on `/forge`, `/forge-plan`, `/forge-pilot`, `/forge-debug` (default lite), `/forge-review`.

## Pilot budget

| Constraint | Limit |
|------------|-------|
| Authors at once | **up to 8**, one fresh author per task, each in a worktree of its own, all landing on one branch (`depends-on.md`) |
| End review | all reviewers **at once**, in one message |
| Landing | **main lands** each author's branch in turn on the working branch (the branch the human is on; no run branch); a conflict goes back once to the author that landed second, resumed with both sides; then the whole suites (the Tests bullet below), in the background, while the reviewers that read start; nothing lands while they run, a branch that arrives meanwhile waits for their end. A single task: no team line; its author also works in a worktree that main makes and removes, and returns its branch; the mends are made in one and landed the same way (a host without worktrees: in the tree, main commits) |
| Mend | **once** per finding — no round counter; the one exception is the read of a large mend (§ Multi-agent) |
| Unattended queue length | **≤ 5** tasks (`depends-on.md`) |

- **`lite`:** author → the whole suites → the close on main. **No** end review, **No** Quality coordinator. The author's Self-check and the suites are the only gates.
- **`standard`:** the team → the end review → one mend → the whole suites → the close on main. Nothing is judged again, except a large mend, read once (§ Multi-agent).
- **`governed` (`strict`):** the Go before the build → the team → the end review with the lenses by signal → one mend → a large mend read once, its High mended → the whole suites → **one fresh re-check**, limited to the High and Critical findings and their fix, nothing after it → the close on main.
- **Tests, each at its level.** **Author & Mend author:** targeted slice tests + fast contracts only (`commands.test_one`, `areas.test`, lint, types, `schema:check`, touched unit/SQL specs, screen journeys of changed screens) — **never** full heavy suites (full SQL suite, `from-zero`, multi-file E2E matrix), unless fast (<30 s) on this machine. **Heavy full suites (`commands.test`, `commands.e2e`):** run **once per wave** on main (after landing if no mend follows, or once after mends — never 3–4× across Author → Reviewer → Mend → Re-check; a reviewer or re-check runs none and reads main's checks, re-running only a specific spec when proving a fix). A suite that did not load every test file is red, whatever it counts; a red goes back once to the author whose commit last changed the failing file (unclear: the provider, else a fresh one). Where no main follows (`/forge-debug`, a sweep's fixer, `/forge-review`, `/forge-flow-test` run alone), that agent runs them once at the end. **CPU & worker cap:** detect cores (`nproc` / `os.availableParallelism()`) and cap test/browser `--workers` to available CPUs (never 4 browser/test workers on a 2 vCPU VM; total heavy workers ≤ cores; whole browser suite runs alone; main sets order). **Anti-loop timeout cap:** if a test command times out **2 times in a row**, a 3rd identical retry is forbidden — stop and diagnose CPU, `--workers`, port or orphaned processes (or alert main). Parallel workers and readers run all at once, or in waves of `profiles.agents_at_once` where the host's quota cuts concurrent agents.

The end review judges **the change and only the change**: the request, real life, the seams.

`backlog.mjs close … --judged`: `lite` → `no` · `standard` without a screen → `review` · `standard` with a screen → `testers` · `governed` → `full`.

**What a team may start at once:** tasks of one plan: what one needs of another is in `## Shared shapes`, and a missing piece is stood in for; a task whose dependency must be *closed* is a later wave with its own end review (`depends-on.md`, also `@landed`). Authors whose tasks change a screen each start the app on a port of their own when `commands.dev` can take one, else one after another (not measured).

Announce: `🧩 Pilot budget: ceremony=standard authors=3 reviewers=request,real life,seams,flow,qa-ux`.

## Judges and lenses

Author ≠ reviewer. The author checks its own work (`notes.md` § Self-check); every reviewer is a **fresh Task spawned by main** that returns its findings; main records them in `review.md` under `## End review` (one sub-section per reviewer) and `## Mend`, and never softens a finding. Each task's own `review.md` holds `## End review` with the findings on its part and `## Mend`; in a run of two tasks or more the review package is one, in the feature folder (`epics/planned/<feature>/evidence/review-run.diff`), and no `review.md` cites another task's folder.

### What every judge returns

One reply to main, no file in the repo (the UI reviewer also saves its screenshots):

1. **Verdict** `pass | fail` — fail if any finding for `code` is Critical or High (`could not verify` is `for: human`: § Raising).
2. **Findings**, ≤7 (flow tester ≤10), in the columns of `forge/packs/core/templates/review.md` (Severity, Blocks merge?, For = `code` or `human`, Finding, Evidence).
3. **Checked and found correct** — a few lines (the flow tester: its flow table), so a pass is more than an empty table.

A reviewer works on the tree at the commit main names. It may run tests and throwaway commands to prove a point and schedules nothing for later. Checklist items that do not apply to this diff are skipped silently.

- **Already a follow-up:** an open follow-up is an idea in `epics/ideas/`, or a task already planned for it in `epics/planned/` — found with `node forge/packs/core/tools/backlog.mjs ideas` and `backlog.mjs list`. One that already says it is not re-reported: mention it under *Checked* as `still open (idea <slug>)`, or `still open (<feature>/<task-id>)`. If this diff makes it worse, it is a finding again: say what changed.
- **Already in the code ledger:** an `open`, `accepted` or `deferred` entry of the area's file in `docs/code-ledger/` on a file you read is not re-reported — `still open (code ledger C-<n>)` under *Checked*. If this diff makes it worse, or walks through it without saying so, it is a finding.
- **Backlog picked up** (listed in the Code handoff, `forge/packs/core/personas/code.md` § 3): judged like the rest of the diff. One that changes what a user sees, widens the task, or is more than a small fix → a finding; the remedy is to take it out, not to grow the task.
- **Lessons** (`forge/packs/core/rules/lessons.md`): a reviewer runs `node forge/packs/core/tools/lessons.mjs list` for the task's areas and files and checks each line against the diff. One broken → a finding, Medium at least, that names it (`breaks L-7`); main records it with `lessons.mjs broken --id L-7`.
- **Two ACs that contradict each other** on the point you judge: a `human` finding naming both, not a `code` defect.

### Catalogue (`forge/packs/core/personas/lenses/`)

| Reviewer | In the end review when |
|----------|------------------------|
| **request** (`forge/packs/core/personas/lenses/light-tester.md`) | `standard` and up, always |
| **real life** (`forge/packs/core/personas/lenses/adversary.md`) | `standard` and up, always |
| **seams** (`forge/packs/core/personas/lenses/whole-change.md`) | two tasks or more in the run |
| **flow** (flow tester) · **qa-ux** (UI reviewer) | a screen is created or changed (§ Screen rule); qa-ux at `governed` adds the zone-by-zone comparison with references |
| **security** | `governed`: auth, permissions, secrets, PII, money, uploads; a new dependency; a new network call or external URL. From `standard`: a migration, or who may do what on the server, on a real database — it builds the database from the migrations (`commands.reset` and the project's own test scripts, no new key) and calls the real functions as several accounts, not only reads. Measured 30 Nov 2026 (first real run): four permission defects found only that way, none by eight reviewers that read; and a small model on a real database reproduced a race four times of four that two readers had only read: readers and the database find different things, both stay |
| **architecture** | `governed`: angular/java pack + structural or API change |
| **correctness** | `governed` only — a second, independent correctness judge for high-risk work; the request reviewer applies the checklist itself, so **do not** spawn a separate correctness lens below `governed` |
| **dry** | `governed`: new helpers/utils across several files |

At `governed` with visual references the UI reviewer is not optional, and missing visual evidence is Critical. `/forge-review` alone runs the Review persona on a diff (`forge/packs/core/personas/review.md`).

## Multi-agent

**Main = orchestrator.** Workers = Task subagents with fresh context.

**No nested spawns:** every worker is spawned by main. A worker never spawns another worker — whether a host allows it depends on its version and settings (often off by default), and where it is off the inner agents silently do not run. Roles that only coordinate (picking lenses, the close) are run by main itself.

| Command | Must spawn |
|---------|------------|
| `/forge` | Nothing by default: Orient is done **on main** when the area is small or already mapped. Orient Task when it is large or unknown; Ground only when Orient could not verify types/APIs; product panel when `complex`. Then what `/forge-pilot` spawns. |
| `/forge-pilot` | One fresh Code agent per task, the tasks `backlog.mjs next` says can run together **started together** (up to 8; a host without worktrees: one after another) → when every task has landed, the reviewers of the level **in one message** → one mend, each finding to the author of that part (resumed; a fresh Code agent when it cannot be) → **the close on main** (here *main* is the orchestrator; the git branch is the working branch; `forge/packs/core/skills/forge-pilot/scrum-worker.md` — **do not** spawn a Scrum Task). Feature queue: `depends-on.md` § Unattended. |
| `/forge-explore` | Explorer Task for heavy sweeps (recommended). |
| `/forge-debug` | Fresh reproduce → root-cause → minimal fix. |

An author that needs a piece another task owns, not there yet, writes the smallest version of it from `task.md` § Shared shapes and goes on: it never waits and never redesigns it.

**The mend.** High and Medium defects for `code` are fixed, once. A decision nobody took: the safe side — never a new refusal — is built and told (`decided for you: … (undo: …)`), or it is a question for the owner. A fix that would add behaviour nobody asked for is never written: it is a question. A finding that contradicts a document named in `forge/project.md` → `knowledge`, or a pack of the project's own, is not mended and no safe side is built: the project's rule stands, and both sides, quoted, go on the owner's list. A finding the author disputes is not ruled by main: the safe side is built and it goes on the owner's list as `disputed`, with both sides. **A large or critical mend is read once:** at `standard` or `governed`, when the mends changed more than 300 lines in all (`git diff --shortstat` over the mend commits) or touched permissions, a migration, concurrency/locks or a sync core, one fresh reader (`inherit` when critical, else `profiles.reviewer_model`) gets the diff of the mends and the findings they answer, nothing else. A High goes back once to its author; Medium and Low become ideas at the close (`--idea`). Measured 30 Nov 2026: a 4,400-line mend nobody read left 5 medium and 6 small defects; 3 Dec 2026: a 3-file sync mend introduced a High defect caught only by an `inherit` read. Nothing else is judged again — except at `governed`, the one re-check above, after this read. No auto-debug hop: what is still open goes to the human with the evidence, as one list (the situation → what the code does today → what is recommended → the word that undoes it).

Before each Task: `Spawning agent: <Role or lens>…`.

### Model inheritance (subagents)

**Default: inherit the parent chat's model.** Main and the planner run on the session's model. Do not pass a different `model` when spawning a Task/subagent unless the human or `forge/project.md` opted in — a model key written there **is** the human's explicit request, also for a host whose spawn tool says to inherit unless asked.

A project may choose (`forge/project.schema.md`); Forge never does.

| Source | Behaviour |
|--------|-----------|
| Default / `profiles.subagent_model: inherit` (or key absent) | **Omit** the `model` parameter, or pass `inherit` where the host has that word |
| `profiles.model_profile: <name>` (with `profiles.model_profiles`) | Resolve `coder_model`, `reviewer_model`, `subagent_model`, `agents_at_once`, `testers_model` from that preset first; omitted keys fall back to top-level `profiles.*` |
| `profiles.coder_model: <host-slug>` | Pass that slug on the authors (the Code agents, mend included) |
| `profiles.reviewer_model: <host-slug>` | Pass that slug on the reviewers — except on a real database, a concurrency/sync or money/calc core, or a critical mend read: `inherit` |
| `profiles.subagent_model: <host-slug>` | The default for every other worker (never invent an id) |
| A model key written **per harness** (`claude: …`, `antigravity: …`) | Take your harness's line; none → inherit. Never pass another harness's slug |
| Human says `"profile: <name>"` or `"use X for workers"` | Overrides `project.md` for this session/run without editing files (`backlog.mjs profile <name>` persists it) |

Announce when non-inherit: `🧩 Model: <slug>`. On a quota/rate-limit cut (`resource_exhausted`), if another preset exists in `profiles.model_profiles`, name it in one line so the human can switch quota instead of retrying on the exhausted pool.

**Forbidden:** picking a cheaper model yourself: that is the human's choice.

### Subagent return contract (context firewall)

Every worker returns **≤15 lines** + **artefact path** to main.

Main's own chat stays thin: ≤5 lines + one **Next:** line (command or human gate); cite paths, never paste diffs or logs.

## Severity & loops

| Level | Examples | Action |
|-------|----------|--------|
| **Critical** | Leaked secret, broken authentication/authz, injection path, unrecoverable data loss, **duplicate domain logic**, **ignored visual reference when fidelity required**, broken AC | **FAIL**, mended |
| **High** | Major arch/security wrong, missing required tests, **major visual deviation**, broken output chain | **FAIL**, mended |
| **Medium** | Missing unhappy-path test, incomplete i18n, minor DRY, a wrong result in an uncommon flow | Does not fail the review, but **is mended before close** (once, not judged again) unless the fix widens the task |
| **Low** | Naming nit | Tech-debt note — not a mend alone |

**Weigh reach as well as impact.** The examples give the impact; the level also depends on how the defect is reached. On a normal path, or usable by anyone → the level shown. Same impact but only under unusual conditions (two tabs, a manually edited store, a rare race, a slip such as a double click in a narrow zone, a viewport or input outside what the task lists) → one level lower, and say why in the finding. Each further independent unusual condition lowers it one more level; data loss never goes below Medium.  
**“Blocker”** anywhere in Forge = a finding with `blocks merge? yes`, i.e. Critical or High.

Cross-lens agreement → promote one level (cap Critical). Still open after the mend → the human.

## Never

- Classify UI+refs as `lite`, or pass UI with mockup refs and no evidence
- One author for several tasks, a judge or a fix round per task, a second wave of review, a second mend (the read of a large mend excepted)
- Skip the flow tester and the UI reviewer on a run that changes a screen (from `standard` up)
- Run every task at `governed` by habit, or spawn every lens without signals

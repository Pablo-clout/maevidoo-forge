# Skill: /forge-init

**Ceremony:** lite (bootstrap once per repo)

## Goal

Create or refresh `forge/project.md` so packs and visual QA can be routed, bring the project's own documents to one layout outside `forge/`, and write `docs/vision.md` with the human: what the product is, where it is going, its big features, its architecture and its UI and UX direction (`forge/packs/core/rules/product-docs.md`). Do **not** implement features here.

## Inputs

- Optional: user hints about stack (frontend, backend, visual QA).
- Repo files: manifests (`package.json`, `pom.xml`, `build.gradle*`, `*.csproj`, `Cargo.toml`, `go.mod`, `pyproject.toml`, `composer.json`) if present.

## Procedure

### 0. Migrations — first, every time (`forge/migrations/README.md`)

An update of Forge can change where a project's files live. Each such change is a numbered migration; the project's level is `layout:` in `forge/project.md`. Run, from the project's root:

`node forge/packs/core/tools/migrate.mjs status`

- **No `forge/project.md` yet**: nothing to ask now. Go on; once step 3 has written the file, run `node forge/packs/core/tools/migrate.mjs init`.
  - Exit 0: a new project — the latest level is written, nothing else to do.
  - Exit 3: not a new project after all — it holds something of an older layout. Nothing was written. Have `forge/project.md` committed first (`apply` needs a clean tree: ask the human, or commit that one file when they say so), then follow **Something pending** below.
- **Nothing pending** (exit 0): go on.
- **Something pending** (exit 3): run `… migrate.mjs plan` and show its output as it is. Ask **once**, for all of them together, through the question tool: `Apply` · `Not now`. The plan's `delete forge/…` lines are files Forge itself dropped: say that a file the human changed at one of those paths goes too. On `Apply`, run `… migrate.mjs apply` and report what it printed: what moved, the new level, and the command that undoes it (`git reset --hard <commit>`). It rewrites none of the project's own files: correct what its `cites` lines name (a link, a comment or a test that still points at an old path; a link written relative to a moved file or folder is not listed), then run the project's own tests and link check. It commits nothing: the human reads the diff and commits. Never run `apply` before the human answered `Apply`.
  - It refuses a git tree that is not clean: say so, let the human commit or stash, and run it again. Never work around it.
  - `plan` or `apply` **refuses** (exit 2: the git tree is not clean, no commit yet, a file git was told not to look at), or says a migration **cannot be applied**: it names the files git could not give back (ignored or never added, a symbolic link, outside the project) and what to do. Nothing was changed — `apply` checks the whole run before its first change. Show the message as it is; the human commits, moves or deletes those files, or stops ignoring them, then step 0 again. Never do it yourself to get past it.
  - **A folder git ignores whole**, such as `epics/`: `plan` printed every change all the same, then named the folder once. Those are made by hand. Ask `Make these moves` · `Not now`; on the first, make each one exactly as printed, in order (`mkdir -p` the destination's parent, `mv` from → to, never over a file that exists; `rmdir` the emptied folders; `rewrite …/feature.md — epic: X`: add the line `- epic: X` under its `## Meta`; `create …/feature.md`: that file, three lines — `# Feature: <name>`, `## Meta`, `- epic: X`), then `apply`: it records the level. Then each `create epics/to-sweep/…` line: one `node forge/packs/core/tools/sweep-queue.mjs add --task … --what … --mode … --judged … --check … --date …` per row of the old table that names a task (after the moves it is `epics/archive/to-sweep-before-layout-3.md`); a row that names only a commit takes `--task <date>/<commit>`. Never put the folder in git to get past it.
  - It stops at a migration that fails: it has already undone that migration itself. Report the message, and stop there; do not finish it by hand.
  - `Not now`: go on, and say in step 6 that migrations are pending.

Apart from that case, never move by hand what a migration moves; never write `layout:` yourself — when step 3 rewrites `forge/project.md`, the line stays as it is.

**After migrations 002 and 003 (the three folders, the sweep queue as one file per task — `forge/migrations/002-three-folders.md`, `forge/migrations/003-sweep-queue-files.md`), what a script cannot decide.** Once `apply` has brought the project to the current layout and the human has committed, offer these, each through the question tool (`forge/packs/core/rules/asking.md`), each skipped when there is nothing to offer:

- **A plan written by hand** — a list of lots or tasks in a file no tool reads (`epics/lots.md`, a roadmap, a `TODO`, the tables a project migrated from an older layout still has in `epics/memory.md` and under `## Tasks` of a moved `feature.md` (their links are dead: the tasks are the folders; rows with no folder are work nobody planned yet); look first at the *left where it is* lines of the plan): name each such file, show what it lists, and ask `Turn into ideas` · `Leave`. On the first, one `node forge/packs/core/tools/backlog.mjs idea "<title>" [--text "…"] [--feature <its lot or feature>] [--depends <the items it comes after>] [--areas …]` per line, so that the plan keeps its grouping and its order; the file itself is left as it is.
- **The old `epic.md` texts**, now in `epics/archive/epics-before-layout-2/`: what they say of a theme belongs in `docs/vision.md`. Propose the paragraphs (`forge/packs/core/rules/product-docs.md` § 2) and ask `Accept` · `Not now`; never edit the vision without the answer.
- **The moved journal**, `epics/archive/journal-before-layout-2.md`: a large file that every search of the project meets. Ask `Remove it (git keeps it)` · `Keep it`. On the first: `git rm epics/archive/journal-before-layout-2.md`, left for the human to commit.
- **The queue kept from before migration 003**, `epics/archive/to-sweep-before-layout-3.md`: its rows are now the files of `epics/to-sweep/` (`node forge/packs/core/tools/sweep-queue.mjs list` shows as many). Ask `Remove it (git keeps it)` · `Keep it`. On the first: `git rm epics/archive/to-sweep-before-layout-3.md`, left for the human to commit.
- **What `epics/memory.md` still holds from before migration 002** — a table of features, a list of tasks: nothing reads it any more, and nothing keeps it true. Show it and ask `Keep the conventions only` · `Leave`. On the first, rewrite the file from `forge/packs/core/templates/memory-epics.md` with the project's conventions kept; never drop a line that is not a list of work without showing it.
- **The optional git hooks**: they print what was forgotten in `epics/` after a merge and before a push, and never block. Ask `Install` · `No`. On the first: `node forge/packs/core/tools/backlog.mjs hooks install` — where the project already has hooks or a hooks manager it installs nothing and prints the one line to add: pass that line on.

### 1. Scan (**on main** — no subagent)

`/forge-init` is a **short one-shot bootstrap**. Run the whole skill on the **main agent**. Do **not** spawn a Task/subagent for init (unlike `/forge` orient/ground).

Look for dependency/manifest signals. Produce a short inventory (max ~15 lines):

- Likely languages/frameworks
- Whether a UI seems present
- Whether tests tooling is visible

Do **not** dump large file contents into chat.

### 2. Ask up to 6 numbered questions (stop and wait)

Exactly these six, in this order — skip any the scan or user hints already answered (say `Q3 skipped — Angular detected`); never re-ask, never add more. One conditional Q7 may follow in step 5. The questions about the project's documents come in step 4.

Ask through the host's question tool (`forge/packs/core/rules/asking.md`) — the lists below are the options; hosts cap a call at about 4 questions, so use two consecutive calls. The tool supplies "Other" itself. No question tool → chat fallback: A/B/C + **D) Other (specify)**, user may answer like `1A, 2D: Vite+Vue, 3B`.

1. Primary frontend stack?  
   A) None / backend-only  
   B) React/Next  
   C) Angular (enables pack `angular`)  
   D) Other (specify)
2. Primary backend stack?  
   A) None / frontend-only  
   B) Node  
   C) Java/Spring (enables pack `java`)  
   D) Other (specify)
3. Optional packs? (multi OK — stack packs already covered by Q1/Q2; recommend `safety`)  
   A) None  
   B) `safety` **(Recommended)** — DB/exfil/secrets policy + optional hard deny (`forge/packs/safety/install.md`)  
   C) `hooks` — Cursor mechanical shell deny wrapper (`forge/packs/hooks/install.md`; prefer with `safety`)  
   D) Other (list ids — e.g. `visual-qa`, `product-plus`, `memory-bridge`)
4. Visual QA?  
   A) off  
   B) optional  
   C) required
5. How much ceremony by default? (per task you can still say `min` / `normal` / `strict`)  
   A) auto **(Recommended)** — Forge picks per task from its risk and raises it if a run goes wrong  
   B) lite — plan + code, no review  
   C) standard — one fresh review on every task  
   D) governed — review + specialised lenses on every task
6. Project display name?  
   A) Keep folder name  
   B) Other (specify)

Max **one** follow-up round if answers are incomplete. Then proceed.

### 3. Write `forge/project.md`

Overwrite/create using schema in `forge/project.schema.md`:

```yaml
version: 1
name: <name>
profiles:
  ceremony_default: <auto|lite|standard|governed>
  worker_tier: <strong|fast>   # the model that writes code here; fast when unsure
packs:
  enabled:
    - core
    # optional packs from answers — only ids that exist under forge/packs/
visual_qa: <off|optional|required>
commands:            # only keys the scan found — never guess a command
  dev: <start script, e.g. npm start>
  url: <local URL, e.g. http://localhost:4200>
  test: <unit test command>
  test_one: <how to run ONE test file, per kind of test when they differ — e.g. unit: npx vitest related {files} --run · sql: SQL_TESTS={file} bash run-sql-tests.sh>
  lint: <lint / type-check command>
  build: <build command>
  e2e: <e2e/visual test command>
knowledge:           # only documents the scan found — never invent one
  - path: <e.g. DESIGN.md>
    when: <ui|data|api|always|path glob>
    about: <one line>
# product_lenses: auto   # default; use `off` only for pure infra repos (never ask per task)
notes: <one line from user free text if any>
```

Rules:

- Always include `core`.
- `layout`: never written here. `migrate.mjs` owns it (step 0); an existing line is kept as it is.
- `worker_tier`: ask nothing — write `fast` unless the user's hints say the coding model is a top-tier one; tell the user in the confirmation that this key drives how much review Forge runs and to change it when they change model.
- `coder_model`, `reviewer_model`, `agents_at_once`: ask nothing. Absent, or without a line for this harness → write the line of the harness you run in from `forge/project.schema.md` § Starting values, as a map per harness (omit `agents_at_once` where the table has none); a plain value already there becomes the line of the harness it was written for, kept as it is; never touch another harness's line. Say in the confirmation what was written and that it is theirs to change.
- `safety` enabled on **Claude Code** ⇒ tell the user the pack is only a written policy until the deny hook is installed, and point at `forge/packs/safety/install.md` (the hook is the part that actually blocks a command).
- `commands`: fill from the scan (package scripts, build files, README run section) — **no extra question**. Omit a key you could not confirm; omit the block if none. In the confirmation, tell the user which commands were detected and that the qa-ux tester needs `dev` + `url` to test the UI itself.
- `knowledge`: fill from the scan — **no extra question**. Look for the documents that say how this project is built: a design direction or tokens / theme file (`when: ui`), a conventions or contributing guide (`when: always`), an architecture document or decision records (`when: always`, or the folder they govern), an API contract or schema (`when: api`), a data model (`when: data`). One line each, with what it settles. This list is what lets every later task load the right documents without asking anyone; tell the user which were found and that they can add their own.
- `areas` (`forge/packs/core/rules/areas.md`): fill from the scan — **no extra question** when the project already has a map of its parts with commands that read it (write `decision: mapped` and the commands found). Otherwise leave the block out here and settle it in step 4b. `commands.test` stays the whole suite and `areas.test` is one area: write both. A command the manifest declares but whose script is missing is left out, with a line in `notes:`.
- Q1 C ⇒ `angular`; Q2 C ⇒ `java`; Q4 ≠ off ⇒ `visual-qa`.
- Never invent pack ids that do not exist as directories under `forge/packs/`.
- If user asked for a pack that is not present yet, put a note in `notes:` and enable only existing packs.
- Do **not** ask about product panel/lenses — they auto-detect per task (`forge/packs/core/rules/product-lenses.md`).

### 4. The project's documents — consolidate, then write the vision

What describes the product belongs to the project and lives outside `forge/`: the vision (`docs/vision.md`), the map of features and workflows (`docs/features.md`) and the UI canon (`docs/ui-canon.md`). Rule and reasons: `forge/packs/core/rules/product-docs.md`. Every later plan and every sweep reads the vision, so this step is worth ten minutes. Skip it only when the human says `no vision`, or when `docs/vision.md` exists with `status: confirmed` and nothing sits in an old place (then show the paths and ask nothing).

Run this step on a first install **and after every upgrade of Forge**: it is what brings an older project to the current layout.

1. **What an older Forge left in `forge/`** (rule § 0.1) — the feature map, the UI canon and the sweep ledger — is moved by migration 001, in step 0. Still there? Go back to step 0; do not move them by hand.
2. **Take stock of the project's own documentation, wherever it is** (rule § 0.2): the README, `docs/`, `doc/`, a wiki folder, ADRs, a design document, a tokens file, the harness instruction files. A short table: document, what it covers, and whether it is current, stale or contradicted by the code. Other projects document themselves differently: find what is there before deciding where anything goes.
3. **Propose the consolidation** (rule § 0.3 and § 0.4), through the host's question tool: for each document `cite` (it stays, the vision points to it — the default), `absorb` (its content moves into the vision or the map) or `leave`. One question per document that would be absorbed, moved or removed, and one per contradiction between two documents or between a document and the code. Never move, merge, rewrite or delete a document of the project without that answer.
   A project that already keeps its vision, its feature list or its design rules in its own place keeps them there: record the path under `docs` in `forge/project.md` instead of creating a second file.
4. **Draft the vision from what exists**, in the language the project's people work in (the language of its existing documents, else the one the human writes in; ask only when the two differ). Record it as `docs.language` in `forge/project.md`. Fill the template `forge/packs/core/templates/vision.md`: every line you can support from the repository, with its source; cite the project's documents instead of copying them. Leave a line empty when nothing supports it: never invent a vision.
5. **Ask what the repository cannot say**, in at most two rounds of four questions, each with your best reading as the first option:
   - what the product is and for whom, when the README does not say it in two sentences;
   - where it is going, and what it will deliberately not be;
   - what wins when choices conflict (speed on a phone, simplicity for volunteers, data safety…);
   - the UI and UX feel, when no design document exists;
   - any architectural rule that must never be broken.
6. **Show the result and get it confirmed**: the paths, then one question, `Confirm` · `I will edit it myself` · `Rework a section`. On `Confirm`, set `status: confirmed <date>` and add the first line of *History*. Otherwise leave `status: draft — unconfirmed`: it is still used, and said to be a draft.
7. A project with no code yet: the vision is written from the human's answers alone, and that is its best use.

The features section of the vision holds **broad lines only**. The workflows as they exist are the map, `docs/features.md`: write it now when the project's documents already describe them, otherwise the first sweep builds it.

### 4b. Areas — look once, after the vision (`forge/packs/core/rules/areas.md`)

- **The project already has areas** (step 3 found the map): nothing to ask.
- **A project with no code yet, or a handful of files:** propose the areas from its journeys — a short list, one line each — as one question (`Use these` · `Change them` · `No areas for now`). On yes, write `areas.decision: mapped` and note in `epics/_next-task-prompt.md` that the first task creates the map, the import rule and the per-area test command with the first area.
- **An existing project:** read the signs of § 4 of that rule from the scan (how long the tests take when a recent run is on record, the largest source files, one route table or several, a per-part test command). Two signs or more → one question with the numbers: `Plan the cut` (→ `/forge-plan` with `forge/packs/core/rules/areas-split.md`) · `Later` · `No`. Write the answer in `areas.decision`. Fewer than two → say nothing and write nothing. A sign you cannot measure (no test run on record, nobody to say how many people work here) is **not met**: never count a guess.

Never start a cut here.

### 5. The work folders of a new project (ask once)

If the project has no `epics/` folder, ask the one conditional question:

7. Create the work folders now?  
   A) Yes — the three folders `epics/ideas/`, `epics/planned/`, `epics/archive/`, with `epics/memory.md` and `epics/_next-task-prompt.md` from templates  
   B) No — the first `/forge` creates what it needs

On **7A**:
- create the three folders, empty: `epics/ideas/` (what is not yet a task), `epics/planned/` (the backlog: `<feature>/<task-id>/`), `epics/archive/` (one small file per closed task). Git keeps no empty folder: they are there for the human to see where things will go, and no tool needs them to exist — `node forge/packs/core/tools/backlog.mjs list` on them answers `0 tasks`;
- copy `forge/packs/core/templates/memory-epics.md` → `epics/memory.md` (the project's conventions — never a list of features or tasks);
- copy `forge/packs/core/templates/next-task-prompt.md` → `epics/_next-task-prompt.md`.

A project that already has `epics/` is not touched here: step 0 brought it to this layout, and `node forge/packs/core/tools/backlog.mjs check` says what is left to put right.

Do **not** invent features, tasks or ideas here.

### 6. Confirm and stop

Show the written paths (`forge/project.md`, `docs/vision.md`, and what was moved or cited) + YAML summary, and the migrations applied or still pending (step 0). Tell the user next command is usually `/forge` for a first task. Stop.

## Anti-goals

- Do not start coding.
- Do not create a feature, a task or an idea: Q7 A creates the three folders empty, and nothing in them.
- Do not push.
- Do not load stack pack bodies beyond confirming folder existence.
- Do not spawn subagents for init — keep it on main.

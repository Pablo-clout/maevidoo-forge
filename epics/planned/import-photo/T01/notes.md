# Task notes: import-photo/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- Written by main, or by the Orient agent on a large area (forge/packs/core/personas/orient.md). One fact per line; sub-bullets under a field are fine. -->
- Request (one line): photo d'une recette (livre ou manuscrite) → formulaire « Nouvelle recette » pré-rempli ; ici l'API de lecture.
- code_root: backend/
- Briefs / visual refs read:
- Locations: recipes/service/RecipePhotoController.java (multipart, `Upload.FILE_PART`) · recipes/business/PhotoImage.java (`detect` JPEG/PNG) · recipes/business/RecipeValidator.java (limites) · common/service/ErrorHandler.java · resources/application.properties (multipart 5MB/6MB) · docs/api-recipes.md
- Already exists? / reuse candidates: aucun appel à un service extérieur dans le back ; aucune dépendance Anthropic. Réutiliser détection d'image, codes de champ `FieldCode`, `InvalidInputException`.
- Existing flows on the screen or module touched: <!-- what a user can already do there — author and testers check they still work -->
- Recommended location for new work: `recipes.api.RecipeReading` ; `recipes.business.RecipeReadingService` + interface `RecipeReader` + nettoyage aux limites ; `recipes.data.ClaudeRecipeReader` (adaptateur) ; `recipes.service.RecipeReadingController`.
- Closed work checked: <!-- only when the request builds on earlier work: `backlog.mjs show <feature>/<task-id>` — still true in the code? (path:line) -->
- Navigation gaps: <!-- what could not be found in the repo -->
- Questions for Align: lecteur (Claude / OCR local / les deux) — carte posée à Pablo le 2026-12-06, recommandé Claude.

## Ground
<!-- Optional. Facts checked in the repo: types, APIs, tests that lock behaviour (path:line). -->
-

## Product lenses
<!-- Filled by /forge (main) at planning — workers leave it alone. Load-trace (product-lenses.md) and any `omitted: <brief section> — <reason>` lines (brief-fidelity.md). -->
- class: standard
- loaded: UX (attente longue, échecs) pour T02 ; BO : coût par lecture (quelques centimes) signalé à Pablo

## Plan
<!-- Code writes this BEFORE the first product-code edit. A few lines; one line for a one-line fix. The mend appends `### Mend`. -->
- Approach:
- Files to touch:
- Reuse: <!-- what already exists that you use or extend; "nothing found — searched <where>" otherwise -->

## Decisions
<!-- Only real ones — a choice a future reader could not guess from the code. The close keeps three at most. -->
- [date] decision — why

## Failed approaches
<!-- Only when something was tried and dropped. -->
- [date] tried — failed because

## Code handoff
<!-- Leave out the lines that do not apply. The mend appends a `### Mend` block: what each finding became (fixed · decided for you: … (undo: …) · for the owner · disputed: both sides · left as follow-up). -->
### Build — {{date}}
- read: <files of § Load> · not read: <files> — <why>
- exposes: <names others can now use>   <!-- only when other tasks read from this one -->
- Summary:
- Assumptions: <!-- assumption: <what was decided where the task was silent> — <why> -->
- Left as follow-up:
- Blocking questions: <!-- only if you stopped; main asks the human -->

## Self-check
<!-- PASS = the author's claim that the work is ready for the end review — not a verdict. The mend appends `### Mend` with the tests run and the reviewer's reproduction, now passing. -->
### Build — PASS | FAIL
- Plan written before the first code edit: yes | no
- Commands run: <!-- command → result (npm test → 21 pass, 0 fail); `not run — <why>` otherwise -->
- AC evidence: <!-- AC-1: test name, command, or manual steps → what was observed -->
- Neighbour flows used in the running app: <!-- each existing action on the screen or module touched: before → after (ok | already broken: what | fixed); “none” when nothing runs -->
- UI probe: <!-- one summary line per run (viewport · state); `n/a — no UI touched` otherwise -->

## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:

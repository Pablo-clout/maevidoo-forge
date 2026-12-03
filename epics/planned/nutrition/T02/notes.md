# Task notes: nutrition/T02

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- filled by main at planning -->
- Request (one line): écran « Valeurs nutritionnelles » d'une recette, ouvert depuis sa fiche, aliment d'un ingrédient corrigeable
- code_root: frontend/
- Briefs / visual refs read: docs/vision.md § 5, docs/api-nutrition.md, captures du mode cuisine (/mnt/project-files/mode-cuisine/) pour le ton
- Locations: frontend/src/app/kitchen/ — modèle de zone qui relit GET /api/recipes/{id} (state/cooking : facade, store, repository, mapper ; cook-container/view) · recipes/detail/detail-view.ts (lien /cook écrit en texte) · app.routes.ts (montage des zones) · public/i18n/fr.json · e2e/kitchen/ (simulation d'API propre à la zone)
- Already exists? / reuse candidates: libs/ui-wrapper (dialog, text-field, button, link, message, loading, action-bar), core/format/ingredient.ts
- Existing flows on the screen or module touched: fiche : tags → liste filtrée, Modifier, Cuisiner (action principale), Supprimer (fin de fiche, dialogue)
- Recommended location for new work: frontend/src/app/nutrition/ (nutrition.routes.ts, screen, state/composition), e2e/nutrition/
- Navigation gaps: aucun
- Questions for Align: posées ; « ingrédients sans poids » en attente → « ≈ » + phrase « estimé »

## Ground
<!-- Optional. Facts checked in the repo: types, APIs, tests that lock behaviour (path:line). -->
-

## Product lenses
<!-- Filled by /forge (main) at planning — workers leave it alone. Load-trace (product-lenses.md) and any `omitted: <brief section> — <reason>` lines (brief-fidelity.md). -->
- class: standard
- loaded: PO (scope from the cards), UX (mobile, one hand, readable) — no BO lens (no ops/money)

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

# Task notes: import-photo/T02

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- Written by main, or by the Orient agent on a large area (forge/packs/core/personas/orient.md). One fact per line; sub-bullets under a field are fine. -->
- Request (one line): photo d'une recette (livre ou manuscrite) → formulaire « Nouvelle recette » pré-rempli ; ici l'écran.
- code_root: frontend/
- Briefs / visual refs read:
- Locations: recipes/new/new-container.ts (écran) · recipes/form/form-recipe.ts (`initialValue` : un nouveau brouillon remplace la saisie ; `hasChanges`) · recipes/list/list-view.ts:134-136 (liens « Nouvelle recette ») · state/recipes/data/recipes.image.ts (`RecipeImages.prepare`) · detail/photos-view.ts (choix de photo) · e2e/recipes/
- Already exists? / reuse candidates:
- Existing flows on the screen or module touched: créer une recette à la main (titre, portions, catégorie, ingrédients, étapes, étiquettes avec suggestions), quitter avec confirmation, erreurs 400 sur les lignes ; liste : recherche, filtres, « Nouvelle recette ».
- Recommended location for new work:
- Closed work checked: <!-- only when the request builds on earlier work: `backlog.mjs show <feature>/<task-id>` — still true in the code? (path:line) -->
- Navigation gaps: <!-- what could not be found in the repo -->
- Questions for Align: voir T01.

## Ground
<!-- Optional. Facts checked in the repo: types, APIs, tests that lock behaviour (path:line). -->
-

## Product lenses
<!-- Filled by /forge (main) at planning — workers leave it alone. Load-trace (product-lenses.md) and any `omitted: <brief section> — <reason>` lines (brief-fidelity.md). -->
- class: standard
- loaded: UX (attente 5-30 s, échecs lisibles, saisie jamais perdue — vision § sécurité des recettes)

## Plan
<!-- Code writes this BEFORE the first product-code edit. A few lines; one line for a one-line fix. The mend appends `### Mend`. -->
- Approach (domain first, then screens, then e2e/captures):
  1. model: `RecipeReading` + `ReadingFailure` + `readingFailureOf(error)` (400 `file` → same failures as the pre-send refusal; 503 → `unavailable`; 422 → `noRecipe`; anything else → `failed`); `quantityText` taken out of `toDraft` (one copy).
  2. data: `RecipeReadingDto`; mapper `toReading` (unknown category → null) + `draftFromReading` (null → 4 / `main`, empty list → one empty row); repository `readPhoto(photo, signal)` — multipart `file`, 90 s front-end timeout, mapping inside the `try`.
  3. store: resource `reading`; facade `readPhoto(file): Promise<DraftRecipe | null>`, `cancelReading()`, `statusReading`, `failureReading`, `holdPhotoToRead(file)` / `takePhotoToRead()` (list → new screen); `reset()` cancels the reading. Mock facade follows.
  4. `form/photo-picker.ts` (ui-button + hidden `<input type=file accept="image/*">`, no `capture`): used by the list bar and the new screen.
  5. `FormRecipe.prefill(draft)` (fill, keep the starting point → modified; focus title) and `locked` input (inert form + bar while reading; dialogs stay usable).
  6. `new/import-photo-view.ts` (presentational): the action, the replace confirmation (before the picker), the reading message with « Annuler », the « vérifiez » message, the failure texts. NewContainer wires it; takes the held photo from the list.
  7. List view: « Importer depuis une photo » beside « Nouvelle recette » (both states of the bar); container holds the file then navigates.
  8. fr.json `form.import.*`, `list.import`; docs/api-recipes.md « Front end » paragraph; e2e journey + failure; captures.
- What is concerned (`RecipesFacade` gains abstract members → every implementation must follow; the compiler finds them):
  - `facade/recipes.facade.impl.ts` — change
  - `testing/recipes.facade.mock.ts` — change
  - `facade/recipes.facade.impl.spec.ts` repository mock typed `keyof RecipesRepository` — change (adds `readPhoto`)
  - `toDraft` (validators) — change: uses the shared `quantityText`
  - `edit/edit-container.ts`, `detail/*` — no change (they use neither prefill nor reading)
  - `detail/photos-view.ts` hidden file input — no change (left as is: no drive-by refactor; the picker is new, used by the two new entry points)
- Files to touch: state/recipes/{model/recipes.model.ts, model/recipes.validators.ts, data/recipes.dto.ts, data/recipes.mapper.ts, data/recipes.repository.ts, store/recipes.store.ts, facade/*.ts, testing/recipes.facade.mock.ts} + their specs; form/{form-recipe.ts,.html, photo-picker.ts}; new/{new-container.ts, import-photo-view.ts} + spec; list/{list-view.ts, list-container.ts} + spec; public/i18n/fr.json; docs/api-recipes.md; e2e/recipes/{api-simulated.ts, import-photo.spec.ts}.
- Reuse: `RecipeImages.prepare` (reduction), `PHOTO_UNREADABLE`/`FieldErrorCode` refusal codes and the `photoFailureOf` field logic, `LastWins` (cancel), `newDraft`/`EMPTY_INGREDIENT_LINE`, `toCategory`, `toAppError`, `UiButton`/`UiMessage`/`UiDialogConfirmation`, the hidden-input pattern of `photos-view.ts`, `inputGuard` (AC-4 comes from `hasChanges`). `Announcer` (core/announcements): not needed — `ui-message` with `role=status` announces the reading, as photos-view does.

## Decisions
<!-- Only real ones — a choice a future reader could not guess from the code. The close keeps three at most. -->
- [2026-12-06] Facade of the reading keeps verbs outside the fixed vocabulary of angular/architecture.md § 4 (`readPhoto`, `readWithClaude`, `declineClaude`, `cancelReading`, `holdPhotoToRead`, `takePhotoToRead`) — why: a reading is none of `load/search/select/save/remove/reset` (it stores nothing, returns a draft for the form; Claude is a second reader the cook accepts or declines; a picture handed from the list to the new screen); folding them into `load(...)`/`select(...)` with modes would hide what each does and touch every caller and spec for no behaviour. Same footing as the existing `suggestTags`, `savePhoto`, `selectCover`, `removePhoto`. Review F5, mend: recorded, not renamed.

## Failed approaches
<!-- Only when something was tried and dropped. -->
- [date] tried — failed because

## Code handoff
<!-- Leave out the lines that do not apply. The mend appends a `### Mend` block: what each finding became (fixed · decided for you: … (undo: …) · for the owner · disputed: both sides · left as follow-up). -->
### Build — 2026-12-06
- read: docs/api-recipes.md § Photos of a recipe (« Front end ») and § Reading a recipe from a photo · new/new-container.ts · form/form-recipe.ts (+ .html, .css, input-guard.ts) · form/messages.ts · state/recipes/ (data/recipes.image.ts, recipes.repository.ts, recipes.mapper.ts, recipes.dto.ts, facade/, store/, model/, testing/, providers, index) · detail/photos-view.ts · forge-ui-detail/principles.md + anatomy.md (button, dialog, message) · e2e/recipes/api-simulated.ts + photos.spec.ts · angular personas/architect.md + rules/architecture.md, coding-standard.md · not read: docs/ui-canon.md — does not exist (task § Load says so); docs/lessons.md — does not exist
- loaded during the work: list/list-view.ts, list-container.ts (+ spec) — the list entry of AC-1; libs/ui-wrapper (button, message, dialog, action-bar, testing) — wrappers used; libs/shared-state/core (LastWins, resource) — cancel and status; docs/code-ledger/recipes.md — backlog
- exposes: `RecipesRepository.readPhoto(photo: Blob, signal?): Promise<RecipeReading>` · `RecipesFacade.readPhoto(file): Promise<DraftRecipe | null>`, `cancelReading()`, `holdPhotoToRead(file)`, `takePhotoToRead()`, signals `statusReading`, `failureReading` · model `RecipeReading`, `ReadingFailure`, `readingFailureOf`, `READING_TIMEOUT_MS`, `ReadingErrorCode` · mapper `toReading`, `draftFromReading` · validators `quantityText` · `FormRecipe.prefill(draft)` and input `locked` · `PhotoPicker` (form/photo-picker.ts) · `ImportPhotoView` (new/import-photo-view.ts) · e2e `simulateApi(...).reading.answer`, `READ_DRAFT`
- Summary: « Importer depuis une photo » on « Nouvelle recette » (top of the form, with a one-line hint) and in the list bar beside « Nouvelle recette » (both bar states). The picture is redrawn by `RecipeImages.prepare`, sent to `POST /api/recipes/readings`; while reading: `role=status` message with « Annuler » (accessible name « Annuler la lecture de la photo »), the action busy, the form and its bar `inert`. Read → `prefill` (start kept → modified → AC-4 through `inputGuard`), « Recette lue… Vérifiez chaque champ » (status), focus on the title. Typing present → « Remplacer votre saisie ? » (Garder ma saisie / Remplacer) before the picker. Failures: one `role=alert` text each, form untouched, focus back on the action. docs/api-recipes.md « Front end » paragraph written.
- Shared wrapper touched: `libs/ui-wrapper/confirm-dialog.css` — dialog buttons sized on their label (`flex-basis: auto`) so « Garder ma saisie » never wraps (probe Medium `wrapped-label` at 390 px); other dialogs checked (« Rester / Quitter » still side by side at 390).
- assumption: repository method named `readPhoto` returning a `Promise` (not `read(photo): Observable` as § Shared shapes wrote) — `read(id)` already exists, and architecture.md § 2 requires `Promise` + `AbortSignal` from a repository; no other task reads it.
- assumption: facade `readPhoto` resolves the form's `DraftRecipe` (the mapper's `draftFromReading` runs in the facade), so screens never see `RecipeReading`.
- assumption: 400 `file` `required` → the « illisible » text (the app never sends an empty part); 413 from a proxy → « trop lourde »; a 503 without the contract's code (proxy) → « La lecture a échoué ».
- assumption: no « Réessayer » button after a failure: the action stays right above the message (re-pick the photo); a retry that re-sends the same picture is a follow-up if Pablo wants it.
- assumption: the form is not dimmed while reading (inert only, the message says it is reading) — dimming would lower text contrast.
- Backlog picked up: C-21 fixed (`recipes.mapper.spec.ts` describe names, `new-container.ts` header comment, `RecipeResumeDto`/`toResume` → `RecipeSummaryDto`/`toSummary` in `recipes.dto.ts`, `recipes.mapper.ts`) — in the same commit as the task (the files carry task changes too).
- Left as follow-up: `detail/photos-view.ts` keeps its own hidden file input (could use `PhotoPicker`; not changed: no drive-by refactor).
- Blocking questions: none.

### Mend — 2026-12-06
- F1f fixed: while reading, the bar is no longer `inert`: « Annuler » and « Enregistrer » (and « Recharger la recette ») get `[disabled]="locked()"` → `aria-disabled="true"`, presses ignored, and the wrapper greys an unavailable (not busy) button (`libs/ui-wrapper/button.css`: `grayscale(1)`, opacity 0.55 — shared: the stepper's −/+ at their limit and food-picker's disabled choices look the same, which is what disabled means). The reading's own cancel now reads « Annuler la lecture » (accessible name unchanged « Annuler la lecture de la photo »). form-recipe.html, form-recipe.ts (doc), fr.json.
- F2 fixed: « Lecture de la recette sur la photo… Cela peut prendre jusqu'à deux minutes. » (fr.json).
- F5 decided: deviation recorded in § Decisions (smaller safe change than a rename across facade, mock, container and specs); undo: rename later if the owner wants the vocabulary forced.
- F7 fixed: detail/photos-view.ts uses `form/photo-picker.ts` for « Ajouter une photo » (its own hidden input, `choose`, `pick`, `ElementRef` removed); same look (secondary), same busy, `focusAdd` via `PhotoPicker.focus()`.
- Left as follow-up: at 390 px the reading text breaks « jus-qu'à » (the message's `hyphens: auto`); readable, wording kept as asked.

## Self-check
<!-- PASS = the author's claim that the work is ready for the end review — not a verdict. The mend appends `### Mend` with the tests run and the reviewer's reproduction, now passing. -->
### Build — PASS
- Plan written before the first code edit: yes
- Commands run (final tree):
  - `npm --prefix frontend test -- --include='src/app/recipes/**'` before the first edit → 12 files, 141 passed
  - `npm --prefix frontend test` → 33 files, 293 passed, 0 failed
  - `npm --prefix frontend run lint` → All files pass linting
  - `npm --prefix frontend run build` → bundle generation complete, no warning
  - `npm --prefix frontend run e2e -- --trace off` → 26 passed (2 new: import-photo.spec.ts)
  - `mvn -q -f backend/pom.xml verify` → not run — backend untouched (T01's)
  - mutation check: `prefill` without keeping its start → the AC-4 container test fails (restored)
- AC evidence:
  - AC-1: new-container.spec « opens the phone picker: camera or gallery, any image » (`accept=image/*`, no `capture`); list-container.spec « with recipes / empty: Importer depuis une photo opens the picker here, keeps the picture and opens Nouvelle recette »; new-container.spec « a picture chosen on the list is read when the screen opens, after the reset »; e2e journey starts on the list.
  - AC-2: facade spec « redraws the picture, sends it… », « cancelReading… », « a cancel while the picture is being redrawn sends nothing », « reset abandons the reading »; repository spec « answered after 90 s fails »; container « reading: announced, action busy, form inert… », « Annuler stops the wait… »; e2e both journeys.
  - AC-3: mapper spec (`draftFromReading`: 4 / main / empty rows / decimal comma); container « …then filled, vérifiez said, focus on the title », « Enregistrer sends it »; e2e photo → form filled → Enregistrer → card « Tarte aux pommes de mamie », stored ingredients checked.
  - AC-4: container « a form filled by a photo counts as modified: leaving asks ».
  - AC-5: container « asks to replace it before the picker; Garder ma saisie keeps it »; e2e « importing over a typing asks first… » (the real picker opens from « Remplacer »).
  - AC-6: model spec `readingFailureOf`; facade spec (pre-send refusals, 400 format/too_long, 422, 503, 502, 0, 404); container `it.each` of the six texts (alert, form intact, focus on the action); e2e 422, 503, not an image (nothing sent), « Annuler ».
  - AC-7: all texts in fr.json (`form.import.*`, `list.import`); buttons are `ui-button` regular (48 px); lint green; captures below; probe below.
- Captures (simulated API, deviceScaleFactor 1, in evidence/): 390x844-{list,idle,reading,filled,replace-confirmation,failure-no-recipe}.png and 320x568-{same}.png — looked at: nothing cut, labels on one line, the bar stays at the bottom with both list actions at 320x568.
- Neighbour flows used in the running app (e2e, before → after): create/open/edit/delete, leave with changes, list pages, tags and categories, search focus, « Tout afficher », photos of a recipe — all passing before and after.
- UI probe (dev server port 4300, `--mobile`, `--scale "4,8,12,16,24,32,48"`):
  - 390x844 /recipes/new as loaded: 0 High, 0 Medium, 1 Low (`cramped-chevron` on the category select — existing wrapper, untouched)
  - 390x844 failure (readings blocked → 503): 0 High, 0 Medium, 1 Low (same)
  - 390x844 longest title (120) + replace confirmation: first run 1 Medium `wrapped-label` « Garder ma saisie » → fixed (confirm-dialog.css) → 0 High, 0 Medium, 1 Low
  - 390x844 /recipes: 0 / 0 / 0
  - 320x568: same four states → 0 High, 0 Medium (1 Low, the same select chevron); /recipes 0 / 0 / 0

### Mend — PASS
- Tests covering the change: new-container.spec « reading: … form inert, bar unavailable » (save/cancel `isDisabled` true while reading, false after), « « Annuler la lecture » stops the wait » (label « Annuler la lecture », ≠ bar's « Annuler »; bar presses → no save, URL unchanged); photos.spec (picker swap: same file input selector, click spy, emptied value) — all green.
- Mutation: `[disabled]="locked()"` removed from « Enregistrer » → the reading spec red; restored.
- Reviewer's reproduction (flow: bar looks active while reading, two « Annuler »): e2e `reading at 390x844/320x568` asserts `aria-disabled="true"` and `grayscale` on both bar buttons, forced clicks save nothing and leave nothing, « Annuler la lecture » live → passing. Screenshots (page.route via simulateApi, deviceScaleFactor 1): ../T03/evidence/mend/390x844-mend-reading.png, 320x568-mend-reading.png — looked at: bar greyed, « Annuler la lecture » distinct, nothing cut.
- `npm --prefix frontend test` → 33 files, 320 passed · `run lint` → All files pass linting · `run build` → complete, no warning · `run e2e -- --trace off` → 32 passed (2 new).

## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:

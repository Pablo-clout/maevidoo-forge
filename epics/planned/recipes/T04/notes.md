# Task notes: recipes/T04

## Orient
- Request: lot B-2 (C-2, C-3).
- Locations: `recipes.facade.impl.ts:160-210` (savePhoto, reread, unconfirmedAdd), `:101-114` select, `:257-264` reset ; `detail/detail-container.ts:160-175` (addPhoto, lastPicked, retryPhoto) ; `form/form-recipe.ts:172-186` (confirmExit, release) ; `form/form-recipe.html:131` ; `edit/edit-container.ts:118-141` ; `new/new-container.ts:56-75` ; `form/input-guard.ts:13`.
- Spec qui fige le défaut C-2 : `recipes.facade.impl.spec.ts:339-351`.
- Existing flows: fiche (photos : ajouter, réessayer, couverture, supprimer, visionneuse), formulaire (créer, modifier, étiquettes, ingrédients, étapes, garde de sortie, conflit 409).
- Autre fil en cours sur la zone recettes : import d une recette depuis une photo (branche claude/project-thread-ri7yy3), formulaire pré-rempli — risque de conflit sur form-recipe.

## Plan
Written before the first product-code edit. Area tests green at start (`npm --prefix frontend test -- --include='src/app/recipes/**'`: 12 files, 141 tests).

C-2 (AC-1..3) — `recipes.facade.impl.ts`:
1. `unconfirmedAdd` also keeps the picture sent (`file`, the Blob given to `savePhoto`). `savePhoto(file)` looks first only when `file` is that same picture (« Réessayer » passes back `lastPicked`, the same object); another picture clears the marker and is sent.
2. The marker is cleared by `select` and `reset` (another recipe / a screen opening) and by any successful read of the recipe's photos in `reread` (the truth is known again).
3. Spec: fix `recipes.facade.impl.spec.ts:339-361` (the retry now passes the same Blob), add: another picture is sent; marker dropped on `select` / `reset` / successful re-read.
Places: `unconfirmedAdd` — 4 uses, all in `recipes.facade.impl.ts` → change. `detail-container.ts` `retryPhoto` already passes the same `File` → no change. Mock facade → no change (contract unchanged).

C-3 (AC-4, AC-5) — the form is locked while a save runs (assumption allowed by task § Notes):
4. `form-recipe.html`: the `<form>` gets `inert` while `sendInProgress()` or once released (the window between a successful save and the navigation): nothing can be typed, clicked or focused in it; Cancel / Save in the action bar stay outside it, as today.
5. `release()` becomes a signal flag (read by the template). `edit-container.ts`, `new-container.ts` → no change (they already pass `sendInProgress` and call `release()`).
6. Specs: new / edit container — during a save the form is inert (typing is impossible), it is editable again after a failure; existing specs stay green.
Places `release()`: `edit-container.ts:129`, `new-container.ts:66` → no change (same call, same meaning). `sendInProgress` input: both containers → no change.
Reuse: `reread`, `lastPicked`, `release()`, `inputGuard` as they are; no wrapper change (`inert` is native, no `readonly` input on the wrappers).

### Mend
Fresh author (the first one is gone); read `review.md` § End review, `task.md`, these notes. Written before the edits.
1. Adversary 1 / flow tester Low 1 (main's ruling, safe side): `savePhoto` treats the same picture picked again as « Réessayer » — `samePicture(sent, picked)`: same object, or both `File` with the same name, size, type and lastModified. A different picture is still sent (AC-1).
2. Adversary 2 (main's ruling): the look decides « saved » by photo ids — `unconfirmedAdd.before` holds the ids before the send; `addedSince(before, photos)` replaces both count checks (the retry's look and the re-read right after the lost send). `recipes.facade.impl.ts` only; contract doc of `savePhoto` (`recipes.facade.ts`) updated.
3. Specs: facade (same file re-picked → no duplicate, a different file → sent; ids not count), e2e `photos.spec.ts` (the reviewer's repick reproduction in a browser).
Not mended (main files them as follow-ups): locked fields' visual cue, Cancel during a save, wrapped busy label.

## Code handoff
read: `epics/sweeps/code-2026-12-04.md` § C-2, C-3 · `docs/code-ledger/recipes.md` · `forge/packs/angular/rules/architecture.md` · `forge/packs/angular/rules/coding-standard.md` · `backlog.mjs show photos/T02` · `docs/vision.md` (grep for the priorities only: no match on « priorit » / « jamais perdre ») · not read: Java packs — no backend change (task § Load « left out »).
- C-2 (`recipes.facade.impl.ts`): `unconfirmedAdd` now keeps the picture sent (`file`). `savePhoto` clears the marker at every call and looks first only when the same `Blob` comes back (« Réessayer » passes `lastPicked`, the same `File`); if that look fails, the marker is put back (the next retry looks again) and the network failure shows as before. Another picture is sent normally. `select` and `reset` clear the marker; a later add whose re-read succeeds leaves it cleared. Contract doc of `savePhoto` (`recipes.facade.ts`) says a retry must pass the same file.
- C-3 (`form-recipe.ts|html`): the `<form>` gets `inert` while `sendInProgress()` and, after a successful save, from `release()` until the screen is left (`locked` computed; `released` is now a signal). Nothing can be focused, typed or clicked in the fields while a save runs; Cancel / Save (action bar, outside the form) are unchanged. A failed save (400, 409, 404, 500) unlocks the form with what was typed. No change to `edit-container.ts` / `new-container.ts` / `input-guard.ts`.
- assumption: AC-4 is met by its first branch (fields not modifiable during the send), as task § Notes allows; `inert` (native, no wrapper change) rather than `readonly` inputs on three wrappers or a disabled fieldset (no layout change, no grey flash on fast saves). No visual cue besides the busy « Enregistrement… » button.
- assumption: after a retry whose look finds the photo count unchanged, the picture is sent (as before); a photo added meanwhile from another device still counts as « saved » (existing photos/T02 rule, unchanged).
- Backlog picked up: none — C-17, C-19, C-20, C-21 touch files outside this change (repository, shared core, mapper) or are refactors; C-16 is not small.
- Follow-up: none.

### Mend
- decided for you: after an add of unknown outcome, the same picture picked again (same object, or a `File` with the same name, size, type and lastModified) acts as « Réessayer »: it reads the recipe first and is not sent when it was saved; a different picture is sent as before (undo: in `recipes.facade.impl.ts` `savePhoto`, compare `unknown.file === file` instead of `samePicture(unknown.file, file)`).
- decided for you: « it was saved » is decided by photo ids — a photo id there after the send that was not before — in both the retry's look and the re-read right after the lost send (undo: `addedSince` back to `photos.length > before.size`).
- Limit, said plainly: ids fix the case « saved while another photo was deleted elsewhere » (a count said not saved → duplicate). A photo **added from another device** while the outcome is unknown still reads as « saved »: its id is new too, and the API does not say which photo a lost send became. Only a backend change (e.g. an idempotency key on the add) closes that — question for the owner, nothing built.
- Spec fixture changed: « an add failed (server, or 10 photos…) » opened with [4] and re-read [3] (a photo 3 appearing, unrealistic); now opens with [3, 4] and 4 is deleted elsewhere — same intent, otherwise 3 would count as a new photo under the ids rule.
- Left as follow-up (main files them): no visible cue on the locked fields; Cancel during a save; the busy label wrapping at 360/390.
- Files: `recipes.facade.impl.ts`, `recipes.facade.ts` (doc), `recipes.facade.impl.spec.ts`, `e2e/recipes/photos.spec.ts`. No UI change (probe gate not needed).

## Self-check
PASS (ready to be judged). Plan written and saved before the first product-code edit.
- Start state: `npm --prefix frontend test -- --include='src/app/recipes/**'` → 12 files, 141 tests green.
- `npm --prefix frontend test` → 32 files, 258 tests passed.
- `npm --prefix frontend run lint` → All files pass linting.
- `node tools/areas-check.mjs` → OK (273 files, 0 excused imports).
- `npm --prefix frontend run build` → bundle generation complete.
- `npm --prefix frontend run e2e -- --trace off e2e/recipes` → 9 passed (8 existing + 1 new).
- AC-1: `recipes.facade.impl.spec.ts` « after an add of unknown outcome, another picture is sent… » — first add lost, re-read impossible; the second picture is prepared and `addPhoto` called (2nd call), a refusal returns false (no « ajoutée »), the next send of it returns true with its photo. Fails on the base code (checked by restoring the old facade).
- AC-2: « the re-read itself failed: the retry looks first… » — same `Blob` again: still offline → no send; back online with one more photo → `addPhoto` not called again (1 call), true; an unsaved one → sent. `detail/photos.spec.ts` retry passes `[[file],[file]]` (same object) green.
- AC-3: « the marker … is forgotten when a recipe opens, the form resets, or the photos are read again » — after each of `select`, `reset`+`select`, and an add whose re-read succeeded, the same picture is sent without `read` first. Fails on the base code.
- AC-4: `new-container.spec.ts` « while sending, the fields are locked… » (form `inert` during the save; refused → editable with « Crêpes »; saved → stays locked while the card opens) and `edit-container.spec.ts` « while sending, the fields are locked; a conflict unlocks them… ». e2e `journey.spec.ts` « while a save runs, the fields cannot be changed… » in Chromium: POST held, click on Titre does not focus it, typed text not added, card opens with « Tarte ». The e2e and the « locked until the card opens » spec fail when the lock is removed (checked).
- AC-5: existing specs green (save → card, guard « Quitter sans enregistrer ? », 409 + reload, 404, 400 under the row, double press); e2e create/edit/delete journey and « leaving a form with unsaved changes asks first » green.
- Neighbour flows: e2e recipes before → not run before the edits (base assumed green, commit 3b1dc3f); after → 9/9 green (journey, photos add/cover/delete, refused picture, list pages, tags, search focus).
- UI probe: not run — no rendered change (`inert` carries no style; no CSS touched); the saving state needs a held API, covered by the e2e in a real browser.

### Mend
- `npm --prefix frontend test -- --include='src/app/recipes/**'` → 12 files, 147 tests passed (145 + 2 new).
- New facade specs fail on the code before the mend (checked by putting back each old comparison): « the same file picked again counts as « Retry »… » fails with `===`; « the look … goes by photo ids, not by their count » fails with the count.
- `npm --prefix frontend run lint` → All files pass linting.
- `npm --prefix frontend run e2e -- --trace off e2e/recipes` → 10 passed (9 + 1 new). Nothing answered on 4200 before; Playwright's own web server, gone after (4200 → no answer).
- Reviewer's reproduction (`photo.js 10 repick`: saved, answer lost, re-read impossible, same file re-picked → server 1 → 2 photos) replayed as e2e « after a send of unknown outcome, the same file picked again is not sent twice; another one is sent » on the simulated API: server keeps [50], no POST, « Photo ajoutée », photo 1/1; then another picture → 2 photos. Fails with the old `===` comparison (checked).
- AC-1 still true (another picture sent: facade spec + e2e); AC-2, AC-3 specs green; AC-4/AC-5 untouched (form not changed).

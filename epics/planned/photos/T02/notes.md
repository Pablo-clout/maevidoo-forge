# Task notes: photos/T02

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- Written by main, or by the Orient agent on a large area (forge/packs/core/personas/orient.md). One fact per line; sub-bullets under a field are fine. -->
- Request (one line):
- code_root:
- Briefs / visual refs read:
- Locations: <!-- path — why relevant -->
- Already exists? / reuse candidates:
- Existing flows on the screen or module touched: <!-- what a user can already do there — author and testers check they still work -->
- Recommended location for new work:
- Closed work checked: <!-- only when the request builds on earlier work: `backlog.mjs show <feature>/<task-id>` — still true in the code? (path:line) -->
- Navigation gaps: <!-- what could not be found in the repo -->
- Questions for Align: <!-- product decisions left open — main asks the human -->

## Ground
<!-- Optional. Facts checked in the repo: types, APIs, tests that lock behaviour (path:line). -->
-

## Product lenses
<!-- Filled by /forge (main) at planning — workers leave it alone. Load-trace (product-lenses.md) and any `omitted: <brief section> — <reason>` lines (brief-fidelity.md). -->
- class: micro | standard | complex
- loaded:

## Plan
<!-- Code writes this BEFORE the first product-code edit. A few lines; one line for a one-line fix. The mend appends `### Mend`. -->
- Approach:
  1. model: `PhotoRef`, `Recipe.photos`, `RecipeSummary.coverPhotoId`, `PHOTOS_MAX = 10`, `photoAddress(recipeId, photoId, size)`, `PhotoFailure` (unreadable · format · tooLarge · full · missing · network · server) + `photoFailureOf(AppError)` (pure, tested).
  2. data: DTO/mapper (`photos ?? []`, `coverPhotoId ?? null`: tolerant while T01 is not served), repository `addPhoto` (multipart `file`), `coverPhoto`, `deletePhoto` → `PhotoRef[]`; `data/recipes.image.ts`: redraw as JPEG ≤ 1600 px, quality 0.85, orientation from the file (`createImageBitmap(…, {imageOrientation:'from-image'})`), white under transparency; refuses a non-image (`format`) or an undecodable one (`unreadable`) before sending; > 5 MB after redraw → `tooLarge`.
  3. store: `photo: Resource<PhotoChange|null>` + `setPhotos(recipeId, photos)` (recipe opened + its line in the list). facade: `statusPhoto`, `photoChange`, `failurePhoto`; intentions `savePhoto(file)`, `selectCover(photoId)`, `removePhoto(photoId)` on the recipe opened → Promise<boolean>; one photo change at a time (double press/choice = one send); a `select` meanwhile abandons the outcome. Mock facade follows.
  4. detail view: cover under the header (`object-fit: contain`, alt "Photo de <titre>"); section « Photos » after the steps, before the nutrition link: thumbnails (buttons, in order), « Ajouter une photo » (hidden `<input type=file accept="image/*">` opened by a `ui-button`, busy while sending + status message), sentence at 10; failure message per `PhotoFailure`. Viewer `ui-dialog` (full image, « Mettre en couverture » unless first, « Supprimer la photo » → `ui-dialog-confirmation`). Container: announces (Announcer) added / cover / deleted; focus after cover → first thumbnail; after delete → the thumbnail now at that place, else the previous, else « Ajouter une photo »; failure keeps the viewer open with its message.
  5. list view: a fixed slot for the cover thumbnail (`size=thumbnail`, `loading="lazy"`, alt empty: the title is the link's name) on every card as soon as one recipe of the list has a cover, so the titles stay aligned.
  6. i18n keys `detail.photos.*`, `list` nothing new except none; e2e: simulated photo endpoints + journey AC-7; probe at 320/390/1280 with a small mock API server in the scratchpad (backend not available).
- Files to touch: recipes/state/recipes/{model,data,store,facade,testing}/*, detail/detail-view.ts, detail/detail-container.ts (+spec), detail/photos-view.ts (new: section + viewer, to keep detail-view under 400 lines), list/list-view.ts (+ list-container.spec), screen.css, screens.testing.ts, public/i18n/fr.json, e2e/recipes/api-simulated.ts, e2e/recipes/photos.spec.ts (new). Possibly libs/ui-wrapper/button (a `picture` look: a button whose content is an image, no inner padding) — shared, outside the task's areas: flagged in the handoff.
- Places concerned by `Recipe`/`RecipeSummary` gaining a field: recipes mapper (change), screens.testing `recipe()` (change), list-container.spec `summary()` (change), facade/store/repository/mapper specs building recipes (change where the type requires it), e2e/recipes/api-simulated (change), kitchen and nutrition (no change — own models and simulators, they read their own DTOs).
- Reuse: `UiDialog`, `UiDialogConfirmation`, `UiButton`, `UiMessage`, `Announcer`, `LastWins`/generation pattern of the facade, `toAppError`, `appError`, `Resource` helpers; `@app/ui-wrapper/testing` (`panel`, `dialog`, `button`).

### Mend
- 1 (M1 viewer on short phones): cap the viewer image by the screen height left once the title, the « Fermer » bar and both actions are counted (`max-height` in `dvh` minus a fixed allowance, never below a small floor), smaller still while a message shows; probe at 320×568, 375×667, 390×844, 1280×720 with real viewport heights, measuring the actions' bottom against the bar's top.
- 2 (decided for you: re-read after an upload failure): in the facade, after `network`, `server`, `full` or `recipeMissing` on an add, re-read the recipe (`repository.read`) and give the card its photos; one photo more than before the send → it was saved: the add counts as done (no failure, no « Réessayer »). Re-read impossible (still offline) → the failure stays with « Réessayer », and that retry re-reads first and sends only if the photo is still not there. Files: facade impl (+ spec).
- 3: `Announcer.clear()` when a photo action starts (choice made, cover pressed, delete confirmed). File: detail-container (+ spec).
- 4: section failures `network`/`server` (only an add reaches the section with them) use new keys `detail.photos.failure.sendNetwork|sendServer`. File: photos-view, fr.json.
- 5: `tooLarge` reads `{{size}}` (Mo, from `LIMITS.photoBytes`). Files: photos-view, fr.json.
- 6: `photoFailureOf`: status 413 → `tooLarge`. File: model (+ spec).
- 7: U+00A0 before « ? », « ! », « : » in the `detail.photos.*` strings and `detail.delete.title`, `form.reload.title`, `form.exit.title`.

## Decisions
<!-- Only real ones — a choice a future reader could not guess from the code. The close keeps three at most. -->
- [2026-12-04] The photos section is projected into `DetailView` (`<ng-content />` between the steps and « Valeurs nutritionnelles ») from the container, as its own presentational `PhotosView` — so its ten outputs do not have to be relayed through `DetailView`, and `detail-view.ts` stays small.
- [2026-12-04] A `picture` look added to the shared `ui-button` (image edge to edge, no inner padding) — the `card` look's 16 px padding left ~56 px of image per thumbnail at 320 px. It is a change in shared code (`libs/ui-wrapper`), outside the task's areas: undo = use `variant="card"` in `photos-view.ts` and drop the variant.
- [2026-12-04] The list keeps a cover slot on every card only when at least one recipe of the loaded list has a cover: titles align, and a cook with no photos at all sees no column of empty squares.

## Failed approaches
<!-- Only when something was tried and dropped. -->
-

## Code handoff
<!-- Leave out the lines that do not apply. The mend appends a `### Mend` block: what each finding became (fixed · decided for you: … (undo: …) · for the owner · disputed: both sides · left as follow-up). -->
### Build — 2026-12-04
- read: forge/packs/angular/rules/architecture.md, forge/packs/angular/rules/coding-standard.md, docs/api-recipes.md (whole, § Photos of a recipe included), frontend/src/app/recipes/detail/ (detail-view.ts, detail-container.ts, loading-states.ts, detail-container.spec.ts), list/list-view.ts (+ list-container.spec.ts), state/recipes/ (model, dto, mapper, repository, facade, store, mock, providers, index), frontend/libs/ui-wrapper/ (dialog, confirm-dialog, button, message, loading, modal, link, testing/index.ts), frontend/e2e/recipes/ (api-simulated.ts, journey.spec.ts), forge/packs/visual-qa/rules/visual-qa.md (probe and capture sections), forge/packs/core/personas/code.md, forge/project.md, core/announcements/announcer.ts, eslint.config.mjs · not read: forge/packs/angular/rules/pwa.md, library-first.md — left out by § Load (no library added: the browser's createImageBitmap + canvas); docs/lessons.md — does not exist; docs/code-ledger/ — governed task, not opened.
- exposes (for T01 / the end review): front end reads `Recipe.photos` and `RecipeSummary.coverPhotoId`, sends `POST …/photos` (multipart part `file`, a `photo.jpg` JPEG), `PUT …/photos/{photoId}/cover` (no body), `DELETE …/photos/{photoId}`, and shows `/api/recipes/{id}/photos/{photoId}?size=full|thumbnail` straight in `<img src>`. Codes read: `file` → `required|format|too_long`, `photos` → `list_too_long`, `photo_not_found`, `recipe_not_found`.
- Summary:
  - model: `PhotoRef`, `PhotoSize`, `PhotoChange`, `PhotoFailure`, `photoAddress()`, `photoFailureOf()`, `fitWithin()`, `LIMITS.photosMax|photoSide|photoQuality|photoBytes`, `ApiErrorCode.PhotoNotFound`; `Recipe.photos`, `RecipeSummary.coverPhotoId`.
  - data: DTO/mapper (tolerant: a missing `photos`/`coverPhotoId` reads as none, so the app keeps working against a backend without T01, and the kitchen/nutrition simulators need no change); repository `addPhoto`, `coverPhoto`, `deletePhoto`; new `data/recipes.image.ts` (`RecipeImages.prepare`: refuses a non-image type → `format`, undecodable → `unreadable`, redraws as JPEG ≤ 1600 px, quality 0.85, `imageOrientation: 'from-image'`, white under transparency, > 5 MB after redraw → `too_long`).
  - store `photo` resource (its value = which change), `startPhoto`, `setPhotos` (recipe opened + its list line); facade `statusPhoto`, `photoChange`, `failurePhoto`, `savePhoto(file)`, `selectCover(id)`, `removePhoto(id)` — one photo change at a time, outcome dropped if another screen opened; delete 404 `photo_not_found` = deleted; cover 404 drops the photo locally and fails `photoMissing`. Mock facade follows (`responsePhoto`).
  - screens: cover under the header (`object-fit: contain`, alt « Photo de <titre> »); `PhotosView` (thumbnails as `ui-button variant="picture"`, « Ajouter une photo » opening a hidden `<input type="file" accept="image/*">`, busy + « Envoi de la photo… » status while sending, sentence at 10, failure alert with « Réessayer » for network/server; viewer `ui-dialog` with the full image, « Mettre en couverture » (or a sentence for the cover), « Supprimer la photo » → `ui-dialog-confirmation`); container announces added / cover / deleted and places the focus (cover → first thumbnail; delete → the thumbnail now at that place, else the one before, else « Ajouter une photo »; 10th added → that thumbnail; failure in the viewer → stays there). List: cover thumbnail (`size=thumbnail`, `loading="lazy"`, `alt=""`) in a fixed slot.
  - i18n: `detail.photos.*` (fr.json). e2e: photo endpoints in `e2e/recipes/api-simulated.ts` (multipart parsing, content sniffing, limits, codes) + `e2e/recipes/photos.spec.ts`.
  - existing spec `detail-container.spec.ts`: `dialog(root)` → `opened(root)` (the card now holds two confirmations; the recipe's is no longer the first in the page).
- loaded during the work: frontend/eslint.config.mjs — browser-global doors (no rule against canvas/createImageBitmap in data/); tools/areas-check.mjs.
- Assumptions:
  - assumption: a failure of « Mettre en couverture » / « Supprimer la photo » shows in the viewer (it stays open); an add failure, or a photo found gone, shows under the thumbnails — where the person is.
  - assumption: « Réessayer » (network or server failure of an add) re-sends the same picture — a camera shot exists nowhere else; for the other failures the person picks another picture.
  - assumption: a photo deleted elsewhere is « deleted » for « Supprimer la photo » (as a 404 on deleting a recipe already is).
  - assumption: thumbnails are cut square (`object-fit: cover`, proportions kept); the cover and the viewer show the photo whole.
  - assumption: the viewer's title is « Photo n sur N »; thumbnails are named the same (+ « , couverture » for the first).
- Contract: nothing seems wrong. One note for T01: a phone may give HEIC; the app redraws to JPEG before sending, so the server only ever gets JPEG from this front end.
- Left as follow-up: the probe's Low findings that belong to the existing `ui-dialog` wrapper (close button stretched to 528 px at 1280; 43–44 px off-scale spacing from the dialog's auto margin).
- Backlog picked up: none (governed task).

### Mend — 2026-12-04
- 1 Medium (UI review M1, viewer actions under « Fermer » on short phones) → fixed: the viewer's photo is capped by the height the screen has left (`max(6rem, min(60dvh, 100dvh - 24rem))`; 26rem for the cover, whose sentence replaces « Mettre en couverture »; 31rem while a failure shows). photos-view.css, photos-view.ts (`viewer--cover`, `viewer--message`).
- 2 decided for you (real life 1+2, seams L4): after an add fails with `network`, `server`, `full` or `recipeMissing`, the facade reads the recipe again (GET /api/recipes/{id}) and the card takes its photos before the failure shows. After `network`/`server` only, more photos than before the send means it was saved: the add counts as done (« Photo ajoutée », no failure, no « Réessayer »). If the re-read itself fails, « Réessayer » stays offered (the camera shot exists nowhere else), and that retry reads first and sends only if the photo is still not there. (undo: drop `reread()`/`unconfirmedAdd` in recipes.facade.impl.ts.) The coordinator's wording "« Réessayer » only if the re-read shows the photo was not added" is met when the re-read works; when it cannot run, the safe side is to keep the picture and verify before sending.
- 3 Low (request: previous outcome stays) → fixed: `Announcer.clear()` when a photo is chosen, « Mettre en couverture » is pressed, or a delete is confirmed. detail-container.ts.
- 4 Low (UI: generic text on upload failure) → fixed: under the thumbnails, `network`/`server` read `detail.photos.failure.sendNetwork|sendServer` (« La photo n'a pas pu être envoyée… »); the viewer keeps the change texts.
- 5 Low (seams L3) → fixed: `tooLarge` reads `{{size}}`, given from `LIMITS.photoBytes` (5).
- 6 Low (flow: 413) → fixed: `photoFailureOf` maps 413 to `tooLarge`.
- 7 Low (UI: non-breaking space) → fixed: U+00A0 before « ? » and « : » in `detail.photos.*`, `detail.delete.title`, `form.reload.title`, `form.exit.title`. Consequence: the wrappers' test harness (`libs/ui-wrapper/testing`, shared, specs only) no longer turns U+00A0 into a plain space, so a spec compares with fr.json as written.
- Not mended (as told): grey placeholder, full-size cover, 1-year cache vs restored backup.
- Left as follow-up: the request reviewer's suggestion (a file chosen during an upload is dropped silently) — not a finding, not built.

## Self-check
<!-- PASS = the author's claim that the work is ready for the end review — not a verdict. The mend appends `### Mend` with the tests run and the reviewer's reproduction, now passing. -->
### Build — PASS
- Plan written before the first code edit: yes
- Commands run:
  - before the first edit: `npm --prefix frontend test -- --include='src/app/recipes/**'` → 9 files, 102 pass
  - `npm --prefix frontend test` → 29 files, 237 pass, 0 fail
  - `npm --prefix frontend run lint` → All files pass linting
  - `npm --prefix frontend run build` → bundle generation complete, no warning
  - `node tools/areas-check.mjs` → OK, 0 imports between zones excused
  - `npm --prefix frontend run e2e -- --trace off` → 22 passed (recipes 6, kitchen 10, nutrition 6)
  - bite check: removing `[busy]` on « Ajouter une photo » and moving the focus after a delete to the first thumbnail → 2 specs of `photos.spec.ts` red; restored.
- AC evidence:
  - AC-1: `detail/photos.spec.ts` « shows the cover large under the header… » (src `?size=full`, alt « Photo de Crêpes », after the header, before the ingredients) and « without a photo nothing takes the place of the cover »; e2e `photos.spec.ts` (cover `naturalWidth` 1600); shots `several-*`, `one-photo-*` (portrait 3:4 shown 288×384 at 320: not stretched), `no-photo-*`.
  - AC-2: `photos.spec.ts` (unit) « « Photos »: after the steps, before « Nutritional values »… », « a picture chosen: sent; busy and announced… » (one send on a second press), « at 10 photos… », « the 10th photo added… »; redraw: `data/recipes.image.spec.ts` (1600 px, 0.85, `imageOrientation: 'from-image'`, not enlarged); e2e: 2400×1800 PNG arrives as a 1600×1200 JPEG, 1000×3000 → 533×1600; shots `uploading-*`, `ten-*`.
  - AC-3: unit « a thumbnail opens the photo large… » (no « Mettre en couverture » for the cover, Escape closes, focus back on the thumbnail), « « Make it the cover »: … focus on the new cover », « « Delete the photo » asks first… focus on the photo that took its place », « the last photo deleted… focus on « Add a photo » », « delete failed… focus back on « Delete the photo » »; e2e opens with a click and with Enter; shots `viewer-open-*`, `confirm-delete-*`.
  - AC-4: facade spec « a picture refused before sending… », « each refusal of the API has its failure; the photos stay as they were; trying again works », « a double choice while one is sending sends once »; model spec « one failure per case »; unit « each failure has its own message… « Retry » with the same picture » (7 distinct texts); e2e « a picture that cannot be sent says why » (txt → format, broken jpeg → unreadable, both never sent; network cut → alert, « Réessayer » sends the same picture); shot `upload-error-*`.
  - AC-5: `list-container.spec.ts` « each recipe with a cover shows its thumbnail, loaded lazily; titles stay aligned » and « no recipe of the list has a cover: no empty slot »; e2e: thumbnail loaded (`naturalWidth > 0`), `loading=lazy`, both titles at the same left; shots `list-*`.
  - AC-6: lint + areas-check above; texts only in fr.json (`detail.photos.*`); no import out of `recipes`; probe at 320/390/1280: overflow none in every state.
  - AC-7: `e2e/recipes/photos.spec.ts` « photos of a recipe: add, make the cover, delete; the list shows the cover » → passed.
- Neighbour flows used in the running app: before — not used in the running app before the first edit (the unit suite of the area was green); after — the existing e2e journeys on the same screens pass (create → open → edit → delete a recipe, leave a form with changes, « Voir plus de recettes », category/tag/search filters, kitchen « Cuisiner » from the card, nutrition from the card), and the probe saw 0 page errors on the card and the list in every state.
- UI probe (mock API from the scratchpad on its own port; `--scale "4,8,12,16,24,32,48"`; shots in `evidence/`):
  - 320 · several / no-photo / one-photo / ten / uploading / upload-error / viewer-open / confirm-delete / list: 0 High, 0 Medium; Lows: existing step-height drift (long step), crowded-view in the confirmation (a dialog over the card), list card-height drift (long title).
  - 390 · same states: first run 2 Medium (viewer actions' labels wrapped side by side) → fixed (each action 15rem, stacked on a phone) → 0 High, 0 Medium; Lows: 43 px off-scale (dialog margin), crowded-view in the confirmation, list card-height drift.
  - 1280 · same states: 0 High, 0 Medium; Lows from the `ui-dialog` wrapper (close button 528 px wide, 44 px off-scale).
  - focus: on « Ajouter une photo » while sending and after a failure; on « Fermer » when the viewer opens; on « Annuler » when the delete confirmation opens.

### Mend — PASS
- Plan (### Mend) written before the first edit: yes
- Tests of the changed code: `npm --prefix frontend test -- --include='src/app/recipes/**'` → 141 pass; then `npm --prefix frontend test` → 29 files, 241 pass (the harness change touches every area's specs); lint → All files pass linting; build → complete, no warning; `node tools/areas-check.mjs` → OK; `npx playwright test` → 22 passed; `e2e/recipes` alone after the new e2e step → 6 passed.
- New/changed tests: facade « an add failed on the network: … it was saved, no retry needed », « an add failed (server, or 10 photos from another device): the card takes the photos as they are », « the re-read itself failed: the retry looks first… »; photos.spec « a new photo action takes the previous outcome… off the screen », failure texts (send texts, 5 Mo from the parameter); model 413 → `tooLarge`; e2e « a picture that cannot be sent… » now ends with the reviewer's case: saved but answer lost → the card shows 2 photos, « Photo ajoutée », no alert, no « Réessayer », one photo stored.
- Reproduction of M1, now passing (real viewport, no full-page capture; bottom of each action ≤ top of the « Fermer » bar, viewer body not scrolling): 320×568 416/476 ≤ 488 · 375×667 515/575 ≤ 587 · 390×740 588/648 ≤ 660 · 390×844 692/752 ≤ 764 · 1280×720 552 ≤ 564; also with the cover open and with a failure message shown: all visible at every size. Shots: evidence/mend-<w>x<h>-viewer.png, -viewer-cover.png, -viewer-failure.png.
- UI probe (viewer open, `--height` set): 320×568 0 High 0 Medium (1 Low, existing step drift) · 375×667 0/0/0 · 390×740 0/0/0 · 390×844 0/0/0 · 1280×720 0 High 0 Medium (1 Low: the `ui-dialog` close button's width, existing).

## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:

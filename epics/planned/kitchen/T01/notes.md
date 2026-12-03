# Task notes: kitchen/T01

## Orient
- Request (one line): mode cuisine pas à pas, en grand, écran allumé (vision § 3).
- code_root: frontend/ (aucun changement backend)
- Locations:
  - frontend/src/app/app.routes.ts — table des zones montées
  - frontend/src/app/recipes/detail/ — la fiche où ajouter « Cuisiner »
  - frontend/src/app/recipes/state/recipes/ — domaine de référence (forme à copier, pas à importer)
  - frontend/libs/ui-wrapper/, frontend/libs/styles/ — wrappers et tokens
  - frontend/public/i18n/fr.json — textes
  - frontend/e2e/recipes/ — e2e avec API simulée (api-simulated.ts)
  - areas.json, tools/areas-check.mjs, frontend/eslint.config.* (règle maevidoo/borders-zones)
- Already exists? / reuse candidates: formatIngredient (recipes.validators.ts:164), loading-states.ts, ui-wrapper.
- Existing flows on the screen or module touched: fiche → Modifier ; fiche → Supprimer (confirmation) ; fiche → étiquette (liste filtrée) ; états chargement / erreur / introuvable de la fiche.
- Recommended location for new work: frontend/src/app/kitchen/ (+ frontend/e2e/kitchen/)
- Questions for Align: ingrédients en mode cuisine ; ajustement des portions (cartes posées, options recommandées construites).

## Product lenses
- class: standard
- loaded: vision § 2 (une main, lisible de loin, écran allumé, ne rien perdre → étape dans l'adresse)

## Plan
Written before the first product-code edit (2026-12-03). Lessons: `docs/lessons.md` absent — none. Code ledger: `docs/code-ledger/` absent — skipped. Baseline: `npm --prefix frontend test -- --include='src/app/recipes/**'` → 9 files, 103 tests green.

Approach, in small steps (each with its tests, run before the next):
1. **Shared formatting** — move `formatQuantity` / `formatIngredient` from `recipes.validators.ts` to `frontend/src/app/core/format/ingredient.ts` (shared code; a structural `IngredientLine` type so it imports no area). Its spec moves with it.
2. **Wrappers** (`libs/ui-wrapper`) — `UiButton` gets `size="large"` (56 px, new token `--target-large`); new `UiDialog` (modal panel: title, projected content, close button; Escape closes; focus back to the opener); new `UiStepper` (− value + with SVG icons, bounds, `aria-live` value). Tests in `ui-wrapper.spec.ts`, harness functions in `testing/index.ts`.
3. **Kitchen domain** `frontend/src/app/kitchen/state/cooking/` after the reference template: model (`CookingRecipe`, `ScreenWake` codes, servings limits; pure `scaleIngredients`, `stepFrom`, `servingsFrom`), data (dto, mapper, repository `read(id)` = `GET /api/recipes/{id}`, and `screen-wake.ts` — the one door to `navigator.wakeLock`), store (recipe resource + screen-wake state), facade (`select(id)` opens the recipe and keeps the screen on; `reset()` forgets and releases), testing mock, providers, index.
4. **Screen** `frontend/src/app/kitchen/cook/` — container (route `:id`, `step` / `servings` query inputs, URL writes with `replaceUrl`, finish/quit navigation, focus) + view (ingredients screen, one step per screen, bottom bar Précédent/Suivant|Terminer 56 px, swipe, ←/→ keys, Ingrédients panel, wake-lock message) + states (loading / missing / error). `kitchen.routes.ts`, mount at `cook` in `app.routes.ts`.
5. **Recipes card** — « Cuisiner » as the main link of `detail-view.ts` (string route `/cook/:id`), « Modifier » secondary.
6. **Map & texts** — `areas.json` kitchen active with its paths; `fr.json` section `cook` + `titles.cook`.
7. **E2E** `frontend/e2e/kitchen/` (own minimal API simulation: the kitchen area may not import `e2e/recipes/`), screenshots 360×740 / 1280×800 into `evidence/`.

Places concerned (`grep -rn "formatQuantity\|formatIngredient" frontend/src frontend/libs frontend/e2e` → 3 files + the spec):
- `recipes/state/recipes/model/recipes.validators.ts` — change (definitions removed)
- `recipes/state/recipes/model/recipes.validators.spec.ts` — change (its `formatting` test moves to the shared spec)
- `recipes/detail/detail-view.ts` — change (imports the shared function)
- `recipes/form/messages.ts` — change (imports the shared `formatQuantity`)
- `recipes/state/recipes/index.ts` — no change (`export *` of validators; nothing else exported the two names)
- the recipes model may not import shared code (`MODEL_BOUNDARY` forbids `@app/`, `../../`), so the shared function cannot live in shared-state/core's model and be re-exported: callers import it directly.

Reuse decision: `loading-states.ts` + `HeaderScreen` of recipes are imitated, not shared — `LoadingStates` imports `HeaderScreen`, whose « Mes recettes » link and layout belong to the recipes area; moving both to shared code is a refactor of recipes the task does not ask. The kitchen states component is ~40 lines of markup with its own `cook.*` keys. `UiButton`, `UiLink`, `UiBarActions`, `UiMessage`, `UiLoading`, `LastWins`, `Resource`, `AppError`, `TitleDocument`, `FocusArrival` (+ `FOCUS_BY_SCREEN`) are reused as they are.

## Code handoff
read: docs/vision.md § 2, § 5 · forge/packs/angular/rules/architecture.md · forge/packs/angular/rules/coding-standard.md · forge/packs/core/rules/areas.md § 2, § 3 · areas.json · forge/packs/core/skills/forge-ui-detail/principles.md · forge/packs/core/skills/forge-ui-detail/anatomy.md (cards page, button, dialog, message) · frontend/src/app/recipes/detail/ (detail-container.ts, detail-view.ts, loading-states.ts) · frontend/src/app/recipes/state/recipes/ (every layer) · frontend/libs/ui-wrapper/index.ts (+ every wrapper) · frontend/libs/styles/tokens.css · not read: forge/packs/angular/rules/pwa.md, visual-qa rules — left out by § Load (no PWA, no mockup).
loaded during the work: tools/areas-check.mjs, frontend/eslint.config.mjs, frontend/eslint/rules-maevidoo.mjs — how the border and the text rule are drawn; frontend/e2e/recipes/api-simulated.ts — how the API is simulated.

exposes:
- shared `frontend/src/app/core/format/ingredient.ts`: `formatQuantity`, `formatIngredient`, `IngredientLine`, `QUANTITY_DECIMALS` (recipes card, recipe form messages and kitchen use it; removed from `recipes.validators.ts`).
- `@app/ui-wrapper`: `UiButton` `size="large"` (56 px, token `--target-large`), `UiDialog` (modal panel, close button at the bottom, Escape, focus back to the opener), `UiStepper` (− value +, bounds, `aria-live`), harness `panel()`, `stepper()`; shared `modal.ts` (open/close of a native modal, now also used by `UiDialogConfirmation`).
- kitchen domain `kitchen/state/cooking` (index): `CookingFacade` (`recipe`, `statusRecipe`, `errorRecipe`, `screenWake`; `select(id)`, `reset()`), `ScreenWake`, `SERVINGS_LIMITS`, `screenFrom`, `servingsFrom`, `scaleQuantity`, `scaleIngredients`, `provideCookingDomain[Mock]`. Screen Wake Lock: only in `kitchen/state/cooking/data/screen-wake.ts`.
- route `/cook/:id?step=&servings=` (`kitchen.routes.ts`, mounted in `app.routes.ts`); `/cook` alone → `/recipes`.
- tokens `--text-step` (26 px) / `--text-step-wide` (32 px ≥ 600 px).

What changed: kitchen area created and activated (`areas.json`), « Cuisiner » is the card's main link (« Modifier » becomes secondary), `fr.json` section `cook` + `titles.cook` + `detail.cook`, e2e `frontend/e2e/kitchen/` (own minimal API simulation + Screen Wake Lock simulation; screenshots when `EVIDENCE=<folder>`), lint rule `no-hardcoded-text` knows the new wrapper text inputs (`labelClose`, `valueText`, `decreaseLabel`, `increaseLabel`).

- assumption: step and servings changes **replace** the history entry (`replaceUrl`): one entry per visit, so Back leaves the kitchen mode and Back after « Quitter »/« Terminer » returns to the exact place (AC-6 holds both ways).
- assumption: on the last step only the « Terminer » button leaves; → and a left swipe do nothing there (an accidental swipe must not end the recipe).
- assumption: an unreadable `?step=` (letters, negative, decimal, empty) opens the ingredients screen (0); beyond the last step opens the last step.
- assumption: a positive quantity scaled down never shows 0 — it stays at 0,001 (the smallest writable quantity).
- assumption: the focus goes to the h1 on arrival only; on a change of step it stays on the pressed button (or moves to « Suivant » when its button disappeared), and a hidden `role=status` line announces « Étape n sur N ».
- assumption: the panel content is rendered only while open (the stepper and the list are never in the page twice).
- assumption: « Recette prévue pour N portions » is shown under the stepper when the servings differ from the recipe (small addition for clarity, keys in `cook.servings.original`).
- reuse decision: the opening states are imitated (`kitchen/cook/cook-states.ts`), not shared — see § Plan. The kitchen mapper has its own 8-line `toAppError` (status + code; no field errors): the shared core may not import the HTTP client, so the recipes one cannot be moved there.
- follow-up: there is no wrapper showcase route in the repo (architecture.md § 6 asks for one) — the new wrappers have specs and harness only.
- not run: the forge UI probe (`run-ui-probe.mjs`) — replaced by Playwright measurements in `e2e/kitchen/layout.spec.ts` (overflow 320→1280, 56 px buttons in the lower half, step font ≥ 1.4× body) and the screenshots looked at by hand.

## Self-check
Plan written before the first product-code edit: yes.
Commands (final run, on the finished work):
- `npm --prefix frontend test` → 20 files, 157 tests passed
- `npm --prefix frontend run lint` → All files pass linting
- `npm --prefix frontend run build` → bundle complete (kitchen lazy chunks `kitchen-routes`, `cook-container`)
- `npm --prefix frontend run e2e -- --trace off` → 12 passed (8 kitchen + 4 recipes)
- `node tools/areas-check.mjs` → OK — 171 files; 0 excused imports; zone mounts 2
- tests bite: screen-wake re-ask on `visibilitychange` broken on purpose → 3 specs red; restored.

- AC-1: `detail-container.spec.ts` (link « Cuisiner » → `/cook/7`, `link--main`; « Modifier » secondary); e2e journey clicks it from `/recipes/1`; cold open by address in e2e test 2. Card seen at 360 px: Supprimer | Modifier, then Cuisiner full width at the bottom.
- AC-2: `cook-container.spec.ts` « opens… ingredients screen », « one step per screen »; e2e journey (title, h2 Ingrédients, list « 250 g farine », « Étape 1 sur 3 »).
- AC-3: container specs: Next/Previous, « Terminer » on the last step → `/recipes/7`, ←/→ keys within bounds, swipe (short / vertical moves ignored), focus kept; e2e: buttons, ArrowRight/ArrowLeft, mouse swipe, Terminer.
- AC-4: container spec « Ingredients on a step opens them in a panel » (Escape and « Fermer », focus back on « Ingrédients », same step, → ignored while open); wrapper spec « panel »; e2e Escape + focus + step kept.
- AC-5: `screen-wake.spec.ts` with a simulated API: present (asked once), absent, refused, `visibilitychange` re-ask, page opened hidden, release, late grant released; facade spec (hold on select, release on reset); container specs (message when unavailable, mode still works, `reset` on leave); e2e with granted / absent / refused locks (1 request, 1 release on Terminer, « L'écran peut se mettre en veille » shown).
- AC-6: `cooking.validators.spec.ts` (`screenFrom`); container spec « the place is in the address »; e2e reload keeps step + servings, `goBack()` after Terminer returns to step 3, `?step=42` → last step.
- AC-7: `e2e/kitchen/layout.spec.ts` at 360×740 and 1280×800 + widths 320/400/600/800/1024/1280 with a 2000-char step: no horizontal overflow, bar buttons ≥ 56 px, inside the viewport and in its lower half even after scrolling, step font ≥ 1.4× body (26 px vs 18 px phone, 32 px desktop). Screenshots in `evidence/` (ingredients, step-short, step-long, step-long-scrolled, panel × 2 sizes) — looked at: nothing cut; first panel capture showed the stepper touching the list → gap added, recaptured.
- AC-8: container specs: « Quitter » → `/recipes/7` on a step and while loading, loading after 300 ms, 404 / NaN id → « Cette recette n'existe plus » + « Revenir à mes recettes », 500 → « Impossible d'ouvrir la recette. » + Réessayer (select again) + Quitter; e2e missing + failure → Retry → recipe.
- AC-9: all texts in `fr.json` (`cook.*`, `titles.cook`, `detail.cook`); lint `maevidoo/no-hardcoded-text` green (new wrapper text inputs added to its list); specs read texts through `text()` from fr.json; document title = recipe title (container spec, e2e `toHaveTitle`).
- AC-10: `areas.json` kitchen `active` with `frontend/src/app/kitchen/`, `frontend/e2e/kitchen/`; areas-check OK (0 border imports); lint (`maevidoo/borders-zones`) green; recipes links to `/cook/:id` by a string; kitchen e2e has its own API simulation.
- AC-11: `cooking.validators.spec.ts` (`servingsFrom` bounds/unreadable, `scaleQuantity` proportion, 3 decimals, float noise, never 0, `scaleIngredients` leaves quantity-less lines and does not mutate); wrapper spec « stepper » (bounds, `aria-live`); container specs (address `?servings=`, own servings leave it, panel stepper, 1 and 100 disabled, unreadable/101 → recipe's, singular, step text unchanged, facade recipe unchanged); e2e 4→6 servings « 375 g farine / 0,75 l lait / 4,5 œufs / sel », panel − → « 312,5 g farine ».
Neighbour flows: recipes e2e (create/open/edit/delete, leave-form guard, paging, filters) green before (baseline recipes specs 103/103) and after (e2e 4/4, recipes specs 102 — the moved formatting test now lives in `core/format/ingredient.spec.ts`).

### Mend
Code handoff — the end-review findings (review.md § End review), one by one:
1. High, top bar scrolled away (AC-8/AC-4) — fixed: the kitchen view fills the screen (`:host(.cook-frame)`, `height: 100dvh`); only `.scroller` (the step, `tabindex=0`, labelled by the title) scrolls between the fixed top bar (Quitter, Ingrédients) and the bottom bar. Its scroll goes back to the top on each change of screen.
2. High, buttons stacked and pushed to the end at 320×568 (AC-7) — fixed: new `UiBarActions` input `oneRow` (buttons never wrap, aligned at the end); the kitchen nav buttons share the row equally (`flex: 1 1 0`). And with the fixed frame the bar is always the last visible block.
3. Medium, lock taken back by the system while visible (AC-5) — fixed in `screen-wake.ts`: on a `release` that is not ours and the page is visible, ask again; a refusal reports `unavailable`.
4. Medium, title back to « Mode cuisine » after a step/servings change (AC-9) — fixed: the `:id` route has no `title` any more (a query-only navigation re-applied it); the screen sets « Mode cuisine » while opening and the recipe title once loaded. Root of a second race seen in e2e (reload: the translation of « Mode cuisine » landed after the recipe title): `core/navigation/document-title.ts` now cancels a pending translation when a newer title is set (shared code; also covers the recipe card's route title).
5. Low, no way back to the list on load error (AC-8) — fixed: « Revenir à mes recettes » under « Réessayer ».
6. Low, wake-lock message not discreet — fixed: one muted line (`.sleep-note`, `role=status`) after the step, no tinted box.
7. Low, Cuisiner not the single main action on the card — fixed: « Supprimer » moved out of the bottom bar to the end of the card (after the steps, with its failure message next to it); bar = « Modifier » (secondary) + « Cuisiner » (main, larger share `flex: 2`; alone on its row at 360, wider at 1280).
8. Low, lone Suivant 720 px wide at 1280 — fixed: kitchen nav buttons `max-width: 30rem` (480 px), aligned at the end.
9. decided for you: the screen is kept on only once the recipe is loaded — `select()` releases, the load success holds (undo: hold at `select()` again in `cooking.facade.impl.ts`).
10. Suggestion taken: `.step-text` line-height `var(--line-height)` (1.5).
Not done (as instructed): double-tap debounce (owner), recipe changed elsewhere (v1 as is).

Self-check — mend:
- unit tests: `npm --prefix frontend test` → 21 files, 161 tests passed (new: screen-wake « taken back by the system while in view », facade « hold only once loaded / release on select », container « title stays the recipe's », error « back to list », sleep note not a box; wrapper « action bar: one row »; `document-title.spec.ts` race).
- reviewers' reproductions now passing: `e2e/kitchen/layout.spec.ts` at 320×568 and 360×568 with the 2000-char step scrolled to its end: top bar in the upper half, both buttons on one row, ≥ 56 px, in the lower half, inside the viewport; same checks at 360×740, 1280×800 and 320→1280; lone Suivant ≤ 480 px at 1280. Title: e2e journey `toHaveTitle(recipe)` after Next and after a reload (failed before the `TitleDocument` fix, 3/3 green after). Error screen shows « Revenir à mes recettes » (e2e AC-8).
- lint OK · build OK · `node tools/areas-check.mjs` OK (172 files, 0 border imports) · e2e 14/14 passed.
- evidence recaptured (16 shots, incl. `step-long-320x568.png`, `step-long-end-320x568.png`, `step-long-end-360x568.png`) and looked at: bars in view at the end of a long step, one row at 320; ingredients at 1280 with Suivant capped at the right; recipe card at 360: Modifier, then Cuisiner alone at the bottom, Supprimer at the end of the card; sleep note one muted line.

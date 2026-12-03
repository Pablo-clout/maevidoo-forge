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
  1. Domain `nutrition/state/composition/` (template of `kitchen/state/cooking`): model (contract types + rules: nutrient rows, weight text kind), data (dto, mapper, repository: `GET /api/recipes/{id}`, `POST /composition`, `GET /foods?q=`, `PUT /choices`, `DELETE /choices?ingredient=`), store (4 resources: recipe, composition, foods, choice), facade (`select(id)` reads the recipe then computes; `load()` recomputes; `search(q)` latest wins; `save(choice)` / `remove(ingredient)` → Promise<boolean>, recompute on success; `reset()`), mock facade, providers. Tests first for model rules, mapper/repository, facade, store.
  2. Screen `nutrition/composition/`: container (route `/nutrition/:id`, title, focus on arrival, picker open/close, search debounce 300 ms like the list), states (loading / missing / error, as kitchen's cook-states), view (values + toggle + footnote + estimated/uncounted sentence + source + ingredients), picker view (ui-dialog: search field prefilled with the name, results, empty, error+Réessayer, "Revenir au choix automatique", save error+Réessayer). CSS on tokens.
  3. `nutrition.routes.ts` + `app.routes.ts` mount `/nutrition`; `fr.json` keys `nutrition.*`, `detail.nutrition`, `titles.nutrition`.
  4. Recipe card: secondary link « Valeurs nutritionnelles » after the steps, before « Supprimer » (address as text, like `/cook`); test in detail-container.spec.
  5. ui-wrapper: `UiButton` gains `pressed` (aria-pressed: the per-serving / whole-recipe toggle, the food counted) and a `card` variant (a whole tappable block of text: an ingredient, a food); harness `isPressed()`; spec.
  6. e2e `frontend/e2e/nutrition/` (own simulated API: recipes GET + nutrition endpoints) journey + layout at 320/390/1280; UI probe at 320/390/1280 with a scratch mock API server outside the repo.
- Files to touch: frontend/src/app/nutrition/** (new), frontend/src/app/app.routes.ts, frontend/public/i18n/fr.json, frontend/src/app/recipes/detail/detail-view.ts (+ screen.css if needed), frontend/src/app/recipes/detail/detail-container.spec.ts, frontend/libs/ui-wrapper/button.ts|button.css|testing/index.ts|ui-wrapper.spec.ts, frontend/e2e/nutrition/** (new).
- Places concerned (UiButton change): every `ui-button` use — no change (new inputs are optional, defaults keep today's markup: no aria-pressed attribute, variants unchanged).
- Reuse: ui-wrapper (UiDialog, UiFieldText search, UiButton, UiLink, UiMessage, UiLoading), `core/format/ingredient.ts` formatIngredient/formatQuantity, `core/navigation` (FocusArrival, TitleDocument, FOCUS_BY_SCREEN), `@app/shared-state/core` (Resource, LastWins, AppError, HttpStatus), kitchen's structure copied (not imported: zone border).

### Mend
- Merged `claude/project-thread-vdq9nj` (T01's backend, review, amended contract) first.
- S1: `FoodPageDto.items` (contract `Page` = `{ items, page, size, totalItems, totalPages }`); repository spec and simulation answer that shape.
- S2: e2e simulation rebuilt on the real data subset (codes, names, values of `ciqual-2025.csv`, `default-foods.csv`, `pieces.csv`, `units.csv`) and the amended contract (key = words without articles/brackets/plural; search words plural-tolerant; matching default → prefix raw/shortest/code; unit weight kept on a line without food; piece fallback to the automatic match; `ChoiceResult.ingredient` cleaned).
- S3: container clears the foods on open and close (`facade.search('')`); the list is busy (buttons refuse presses, `aria-busy`) while a search loads.
- S4: the current food is pinned first in the picker's list, pressed, whatever the search shows.
- S5 + S13: pressed style limited to `secondary` (tint + main border) and `card`; new `compact` button size (48 px, narrow side padding) for the toggle so both halves stay on one row at 320; `card` padding = `link--card`.
- S6: the tapped food is busy, the others refuse presses, « Enregistrement… » announced (role status).
- S7: « Revenir au choix automatique » as a `secondary` `compact` button (its box on the content edge, one line at 320).
- S8: `button--card` border `--colour-border` (≥ 3:1), no token changed.
- S9: `ui-dialog` title text clamped to 2 lines (on an inner span, so no third line shows in the padding; the full title stays the dialog's accessible name).
- S10: an exact weight equal to the line (« 250 g farine ») is not printed again.
- S11: grams always with one decimal; no hyphenation in the nutrition blocks; the « dont acides gras saturés » wrap accepted (its value stays on the right).
- S12: after « Réessayer » on a failed computation the focus goes to the h1.
- flow #5 (trivial): a counted food with no quantity reads « non compté (quantité manquante) ».
- Files: nutrition/state/composition/data/*, nutrition/composition/*, nutrition/screens.testing.ts, fr.json, libs/ui-wrapper/button.ts|button.css|dialog.css|ui-wrapper.spec.ts, e2e/nutrition/*.

## Decisions
<!-- Only real ones — a choice a future reader could not guess from the code. The close keeps three at most. -->
- [date] decision — why

## Failed approaches
<!-- Only when something was tried and dropped. -->
- [date] tried — failed because

## Code handoff
### Build — 2026-12-03
- read: forge/packs/angular/rules/architecture.md, forge/packs/angular/rules/coding-standard.md, docs/api-nutrition.md, frontend/src/app/kitchen/ (kitchen.routes.ts, cook/cook-container|cook-view|cook-states|cook.css, cook-container.spec.ts, state/cooking/** except screen-wake, screens.testing.ts), frontend/src/app/recipes/detail/detail-view.ts and detail-container.spec.ts, frontend/e2e/kitchen/ (api-simulated, journey, layout), forge/packs/visual-qa/rules/visual-qa.md (§ probe, capturing) · not read: forge/packs/angular/rules/pwa.md, library-first.md — left out by § Load (off topic; the ui-wrapper suffices); kitchen/state/cooking/data/screen-wake.ts — the wake lock, nothing the nutrition screen uses
- loaded during the work: libs/ui-wrapper/* (button, dialog, text-field, link, message, loading, modal, testing) — the wrappers used; libs/shared-state/core/* — Resource, LastWins, AppError; core/navigation/*, core/format/ingredient.ts, core/i18n/transloco-test.ts — reused; recipes/list/list-container.ts — the 300 ms search pause copied; eslint.config.mjs + eslint/rules-maevidoo.mjs — the zone and text rules; forge/packs/visual-qa/tools/run-ui-probe.mjs + ui-probe.js — probe options and its wrapped-label rule
- Summary:
  - New zone `frontend/src/app/nutrition/`: domain `state/composition` (template of kitchen's `cooking`: model + rules, dto/mapper/repository for `GET /api/recipes/{id}`, `POST /composition`, `GET /foods?q=`, `PUT /choices`, `DELETE /choices?ingredient=`, store with one status per resource, facade `select/load/search/save/remove/reset`, mock, providers); screen `composition/` (container, states, view, food picker, css); `nutrition.routes.ts` mounted at `/nutrition` by `app.routes.ts`.
  - Recipe card: secondary link « Valeurs nutritionnelles » after the steps, before « Supprimer » (address written as text).
  - ui-wrapper (shared): `UiButton` gains `pressed` (aria-pressed toggle) and a `card` variant (a tappable block of text that wraps); harness `isPressed()`; spec. Defaults unchanged: every existing `ui-button` renders as before (no aria-pressed attribute).
  - `fr.json`: `titles.nutrition`, `titles.nutritionOf`, `detail.nutrition`, `nutrition.*`.
  - e2e `frontend/e2e/nutrition/`: own simulated API (recipes GET + the four nutrition calls, a 6-food table computing as the contract says), journey (AC-8 + failures) and layout (320/390/1280).
- Assumptions:
  - assumption: the values follow the order the owner listed (energy, carbohydrates/sugars, protein, fat/saturated, fibre, salt), not the EU label order — the AC text.
  - assumption: the weight shown for an ingredient is for the whole recipe (`grams` of the contract) whatever the toggle — the contract gives no per-serving weight.
  - assumption: the picker opens prefilled with the ingredient's name (cut to 100 characters, the `q` limit) and searched at once; typing searches after 300 ms (as the recipe list); only the first page (20 foods) is shown, no "more" — a longer list is narrowed by typing more words.
  - assumption: Escape closes the picker at once even from the search field (a search input would otherwise clear itself first) — host keydown listener in food-picker.ts.
  - assumption: after a failed save the panel stays open with the typed text, the foods and « Réessayer », which resends the same choice; after a failed computation the last values stay on screen under the error and « Réessayer ».
  - assumption: the toggle buttons sit side by side from ~360 px and one under the other at 320 px (the wrapper's own full-width wrapping) rather than with a two-line label.
- Left as follow-up: the probe's `wrapped-label` Medium on card buttons (see Self-check) — an exemption for card buttons, like the one it grants card links, belongs to the visual-qa pack.
- Blocking questions: none.

### Mend
- read: epics/planned/nutrition/T02/review.md (S1–S13, For the owner), docs/api-nutrition.md as amended (§ Ingredient name key, § Food search, § Weights, § Matching), backend/src/main/resources/nutrition/*.csv, backend nutrition code (NameWords, IngredientKey, FoodSearch, FoodMatcher, WeightEstimator, NutritionService, common PageResult) — after merging `claude/project-thread-vdq9nj`.
- S1 fixed: `FoodPageDto.items`; repository spec flushes `{ items, page, size, totalItems, totalPages }`; the simulation answers it.
- S2 fixed: simulation on real lines of the data files (9436 T55, 9440 T45, 9435 T65 with saturated fat "-", 9532 seigle T85, 19033 lait, 22000 « Oeuf cru » 50 g a piece, 11017 sel; default-foods; a subset of units.csv) and the amended rules (key = words without articles/brackets/plural; search words plural-tolerant, ordered as FoodSearch; matching default → prefix raw/shortest/code; a line with no food keeps its unit weight with `grams: null`; piece fallback to the automatic match; `ChoiceResult.ingredient` cleaned, not folded).
- S3 fixed: the container calls `facade.search('')` on open (before the new search) and on close; results of a running search are disabled and the list `aria-busy`.
- S4 fixed: the food counted now is pinned first, pressed, even after a failed or narrowed search. The raw name stays the prefilled search (the amended backend search tolerates plurals/articles/brackets).
- S5 fixed: pressed = tint + main border on `secondary`/`card` only; toggle uses new `size="compact"` (48 px, 8 px side padding) and `flex: 1 1 auto`: one row at 320.
- S6 fixed: `savingCode` → the tapped food busy, the others disabled; `<p role="status">` reads « Enregistrement… ».
- S7 fixed: secondary compact button, box at the content edge (x = 16 at 320).
- S8 fixed: `button--card` border `--colour-border` (#8a847a on white ≈ 3.6:1); no token changed.
- S9 fixed: clamp in `ui-dialog` (shared wrapper: the kitchen panel's short title is unchanged).
- S10 fixed: an exact weight equal to a line in g/gr/gramme is not repeated; « 0,25 kg » still shows « 250 g ».
- S11 fixed: grams always one decimal (« 2,0 g »); `hyphens: manual` on the screen, the card texts and the projected message paragraphs; « dont acides gras saturés » wrap accepted (value stays right).
- S12 fixed: `recompute()` → load + focus on the h1.
- S13 fixed: card padding `--space-4` as `link--card`; pressed style scoped (see S5).
- flow #5 (trivial, done): a counted food on a line with no quantity reads « non compté (quantité manquante) »; a line with no food still reads « non compté ».
- decided for you: weights « ≈ 150 g » / « 250 g » use no-break spaces in fr.json so the right-aligned weight never splits while « non compté (quantité manquante) » may wrap (undo: plain spaces + `white-space: nowrap`).
- Left as follow-up: the probe's `wrapped-label` Medium on multi-line card buttons (by design, see Build).

## Self-check
### Build — PASS
- Plan written before the first code edit: yes
- Commands run (final, on the finished work):
  - `npm --prefix frontend test` → 26 files, 197 tests passed, 0 failed
  - `npm --prefix frontend run lint` → All files pass linting
  - `node tools/areas-check.mjs` → OK — 195 files, imports between zones excused: 0, zone mounts through app.routes.ts: 3
  - `npm --prefix frontend run e2e -- --trace off` → 20 passed (kitchen 10, nutrition 6, recipes 4)
  - bite check: removing the "one choice at a time" guard in the facade turns « save: keeps the choice… » red.
- AC evidence:
  - AC-1: detail-container.spec « opens the recipe of the address and shows it » — link `/nutrition/7`, `link--secondary`, not in the action bar, after `ol.steps`, before « Supprimer », still one main action; e2e journey clicks it from the card; probe of /recipes/1 at 320/1280: 0 findings, link visible above « Supprimer ».
  - AC-2: container spec « opens the recipe… values of one serving » and « Per serving / Whole recipe » (aria-pressed, values switch, address unchanged); facade spec « select: reads the recipe, then computes » (servings + ingredients sent); e2e: `GET /api/recipes/1` then `POST /composition` with the recipe's body, 324 kcal per serving / 1 298 kcal whole; e2e layout: values ≥ 1.5 × body text.
  - AC-3: container specs « under the values… then each ingredient » (« 250 g », « ≈ 150 g », « non compté » for weight unknown and for food null, « votre choix ») and « nothing estimated, one not counted » (one sentence, no asterisk); asterisk + « Valeur incomplète : … » note on an incomplete value; e2e checks the same on the simulated table (egg fibre missing).
  - AC-4: container specs « pressing an ingredient opens its food picker » (prefilled, searched, focus in the field, typing searches), « choosing a food saves it, closes… focus back », « a chosen food offers Revenir au choix automatique » (DELETE), « Escape or Close »; e2e: flour T55 → « Farine de seigle » via search, PUT body checked, panel closed, focus on the ingredient, 324 → 320 kcal, kept after reload, back to automatic by keyboard (Enter), 320 → 324.
  - AC-5: container specs — loading; 404 / NaN → message + « Revenir à mes recettes »; 500 → « Réessayer » (select again); no ingredient → message, no values (facade spec: no compose call); computation failure → message + « Réessayer » (load) with the values kept; save failure → panel open, text kept, « Réessayer » resends; picker loading / empty / search error + Réessayer / blank / busy. e2e AC-5 tests: save 500 then retry, compose 500 keeps 1 280 kcal then retry, recipe 500 then retry, 404.
  - AC-6: container spec checks `.source` = « Source : Anses. 2025. Table de composition nutritionnelle des aliments Ciqual »; e2e sees it.
  - AC-7: no literal text (lint `no-hardcoded-text` passes; keys `nutrition.*`, `detail.nutrition`, `titles.nutrition*`); zone mounted by app.routes.ts, no import from another zone (areas-check + ESLint borders); e2e layout at 320/390/1280: no horizontal scroll with a 120-character ingredient and the picker open, targets ≥ 48 px; probe below.
  - AC-8: e2e/nutrition/journey.spec « AC-8: card → values → change the food of an ingredient → values computed again » on `e2e/nutrition/api-simulated.ts`.
- Neighbour flows used in the running app: recipe card — tags, Modifier, Cuisiner (main), Supprimer. Before: covered by the recipes and kitchen e2e journeys (unchanged specs). After: recipes journey (create/open/edit/delete) and kitchen journey (card → Cuisiner) pass; card probed at 320/1280: 0 findings, 0 page errors. No broken neighbour found.
- UI probe (scratch mock API serving the e2e simulation + `ng serve --port 4302`, both stopped; `--scale "4,8,12,16,24,32,48"`), states: loaded · whole recipe · longest input (120-character ingredient, very long title) · picker open · picker empty · save error · computation error · missing:
  - 320: 0 High in every state; Medium 3 (loaded, whole, longest, picker empty) or 4 (picker, save error); error and missing 0/0/0; overflow none; 0 page errors; focus on the h1 on arrival, in the search field with the picker open.
  - 390: 0 High; 3 Medium in the content states; error/missing 0; overflow none; 0 page errors.
  - 1280: 0 High; 3 Medium in the content states; error/missing 0; overflow none; 0 page errors.
  - Every Medium is `wrapped-label` on a `button--card` (an ingredient: line / food / weight on three lines by design; a long Ciqual food name at 320 px) — kept: a card is a block of text, the exemption the probe already makes for card links. Lows kept: `off-scale-spacing` 18px (the auto margins that right-align a value and a weight), `stretched-control` at 1280 (cards span the 720 px column, as the recipe list's cards), `style-drift` (a card whose food name wraps). Fixed after the first run: the "of which" value dropping to the left at 320 px, the weight not right-aligned.

### Mend — PASS
- Commands (final): `npm --prefix frontend test` → 26 files, 201 passed · `npm --prefix frontend run lint` → All files pass linting · `npm --prefix frontend run e2e -- --trace off` → 20 passed · `node tools/areas-check.mjs` → OK, 242 files, 0 imports between zones.
- Reproductions now passing:
  - S1: repository spec « GET /api/nutrition/foods?q= » flushes `items`; e2e journey searches « T65 » against the contract's Page and saves 9435; scratch mock `curl /api/nutrition/foods?q=oeufs` → `{"items":[{"code":"22000","name":"Oeuf cru"}],…}`.
  - S2: e2e values computed from the real lines: 331 kcal per serving / 1 323 whole; T65 → 328 kcal and an asterisk on saturated fat; seigle T85 → 1 310; egg « Oeuf cru » ≈ 150 g.
  - S3: spec « the food counted now is first…; results of a search still running cannot be pressed » (search('') on open and close, disabled + aria-busy while loading, press ignored); spec « pressing an ingredient… » sees `[[''], ['farine']]`.
  - S4: same spec — pinned first and pressed, still there after a failed search; e2e: first food button = T55 pressed, then [T55, T65] after typing « T65 ».
  - S5/S13: ui-wrapper spec (compact class, toggle pressed); probe 320: both toggles on one row (screenshot loaded-320), tinted, no main fill.
  - S6: spec « saving: the tapped food is busy, the others refuse presses, "Saving…" is announced ».
  - S7: probe 320 chosen-picker: the button box starts at the content edge, one line (no wrapped-label on it after `compact`).
  - S8, S9: probe screenshots (card border visible; a 120-character name gives a 2-line title ending « … », accessible name 137 characters).
  - S10: spec ingredient rows (« 250 g farine » without weight) and « an exact weight is written when the line does not say it in grams » (0,25 kg → 250 g); e2e asserts the farine card text.
  - S11: spec `g(200)` = « 200,0 g »; probe 320: « Fibres 2,0 g », no split words.
  - S12: spec « "Retry" after a failed computation puts the focus on the heading » (red with the old binding, green now); e2e asserts the h1 focused after « Réessayer ».
  - flow #5: spec « sel » row = « non compté (quantité manquante) »; e2e asserts it.
- UI probe (scratch mock serving the new simulation + `ng serve --port 4302`, both stopped), states loaded · whole · longest · picker · picker empty · save error · computation error · chosen picker · long-title picker:
  - 320: 0 High everywhere; Medium 1 (content states), 2 (chosen picker), 3 (picker, save error); error 0/0/0; overflow none; 0 page errors.
  - 390: 0 High; Medium 1–3; error 0; overflow none; 0 page errors.
  - 1280: 0 High; Medium 1–3; error 0; overflow none; 0 page errors.
  - Every remaining Medium is `wrapped-label` on a `button--card` (« 3 œufs / Oeuf cru / ≈ 150 g », long Ciqual names) — kept as in Build. Fixed during the mend: a 1 px overflow at 320 from « non compté (quantité manquante) » (now wraps), « Revenir au choix automatique » on two lines, a third title line showing in the dialog padding.

## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:

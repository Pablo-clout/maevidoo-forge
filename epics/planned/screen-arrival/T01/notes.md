# Task notes: screen-arrival/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it.

## Orient
- Request (one line): `/forge fix batch B-1 of epics/sweeps/code-2026-12-04.md` (C-1 + C-4).
- code_root: `frontend/`
- Briefs / visual refs read: `epics/sweeps/code-2026-12-04.md` § C-1, § C-4; `/tmp/cs/checked/shared.md` (C-1 rejoué par le vérificateur : focus sur `H1 Mes recettes`, valeur `creme`).
- Locations:
  - `frontend/src/app/core/navigation/focus-arrival.ts:22-29` — `start()` appelle `focusTitle()` à chaque `NavigationEnd` sauf route `FOCUS_BY_SCREEN` ; ne distingue pas changement de chemin et changement de requête.
  - `frontend/src/app/recipes/list/list-container.ts:129-150` — `search()` navigue `?q=` après `SEARCH_DELAY_MS` avec `replaceUrl` ; `filterTags()` navigue `?tag=` (nouvelle entrée d'historique).
  - `frontend/src/app/recipes/recipes.routes.ts:12` — la liste n'a pas `FOCUS_BY_SCREEN`.
  - `frontend/src/app/kitchen/kitchen.routes.ts:14-17` — la cuisine a `FOCUS_BY_SCREEN` (changement d'étape = requête seule).
  - `frontend/src/app/kitchen/cook/cook-states.ts` ≡ `frontend/src/app/nutrition/composition/nutrition-states.ts` à des noms près (diff : clés Transloco `cook.*` / `nutrition.*`, `class="title"` sur le h1 côté cuisine, styleUrl).
  - `frontend/src/app/kitchen/cook/cook-container.ts:24-26` (`idFrom`), `:76-80` (`opening`), `:88-112` (effets select + titre/focus), `:114-117` (`retry`) ≈ `frontend/src/app/nutrition/composition/nutrition-container.ts:27-29, 99-146`.
  - Écart : nutrition referme son sélecteur sur changement d'id, cuisine ne referme pas `panelOpen` (seulement dans `go()`).
- Already exists? / reuse candidates: `FocusArrival.focusTitle()`; `HttpStatus` de `@app/shared-state/core`; `ui-wrapper` (`UiButton`, `UiLink`, `UiLoading`).
- Existing flows on the screen or module touched: liste (recherche, filtre catégorie, filtre étiquettes, « Voir plus de recettes », ouvrir une fiche) ; mode cuisine (ouvrir, Ingrédients, étapes suivante/précédente, glisser, portions, panneau ingrédients, Quitter, Terminer, états chargement/introuvable/erreur + Réessayer) ; nutrition (ouvrir, par portion/recette entière, choisir un aliment, états d'ouverture + Réessayer).
- Recommended location for new work: `frontend/src/app/core/navigation/` pour `idFrom` / l'état d'ouverture ; un composant d'états d'ouverture dans `frontend/src/app/core/` (ex. `core/opening/`).
- Closed work checked: kitchen/T01 (FOCUS_BY_SCREEN sur la cuisine, « never on a change of step »), nutrition/T02.
- Navigation gaps: aucune.
- Questions for Align: aucune — rien ne change un critère visible au-delà de ce que la revue demande.

## Product lenses
- class: standard
- loaded: none — correction technique sans nouveau parcours ; accessibilité (focus) couverte par les AC.

## Plan
- Approach:
  1. C-1 — `FocusArrival.start()` remembers the path of the last `NavigationEnd` (address without `?…` and `#…`); a navigation whose path is unchanged is not a screen change: no focus move, nothing stopped. First navigation and any path change behave as today (h1, or `stop()` on `FOCUS_BY_SCREEN`). Spec `focus-arrival.spec.ts` (new): path change → h1; query-only → focus stays in a field; `FOCUS_BY_SCREEN` → no focus. e2e in `e2e/recipes/journey.spec.ts`: `keyboard.type('creme')`, pause 800 ms, `keyboard.type(' brulee')` → value + focus.
  2. C-4 — `src/app/core/opening/opening.ts`: `idFrom(raw)`, `Opening` (loading/missing/error), `openingOf(status, recipe, error)`, `focusOnArrival(opening)` (the arrival effect + `again()` for id change / Retry). `src/app/core/opening/opening-states.ts`: `OpeningStates` (`app-opening-states`), inputs `state`, `recipeId`, `texts` (`OpeningTexts`: the Transloco keys back/loading/missing/error/backToList), output `retry`; own CSS `opening-states.css` with the common `.top`/`.content`; the two looks that differ today (kitchen: heading `--text-sous-title`, gap `--space-4`; nutrition: heading `--text-title`, gap `--space-6`) kept through two CSS custom properties the container sets (`--opening-title-size`, `--opening-gap`), defaults = nutrition/base h1. Spec `opening.spec.ts` for `idFrom` / `openingOf`.
  3. Cook and nutrition containers use them; delete `cook-states.ts`, `nutrition-states.ts`, both `idFrom`, both `opening` computeds, both `arrived` flags.
  4. AC-6 — cook container's id effect sets `panelOpen(false)`; spec `/cook/7?step=2` panel open → navigate `/cook/8` → panel closed.
- Places concerned (grep `idFrom|CookStates|NutritionStates|CookOpening|NutritionOpening|cook-states|nutrition-states` in `src` + `e2e`):
  - `kitchen/cook/cook-container.ts` — change
  - `kitchen/cook/cook-states.ts` — change (deleted)
  - `nutrition/composition/nutrition-container.ts` — change
  - `nutrition/composition/nutrition-states.ts` — change (deleted)
  - `kitchen/cook/cook.css` / `nutrition/composition/nutrition.css` — no change: `.top`/`.content`/`.title` still used by the views
  - `recipes/detail/detail-container.ts` + `loading-states.ts` — no change (task Boundary: later)
  - `FocusArrival` callers (`app.ts` start; `focusTitle()` in list, detail, edit, cook, nutrition) — no change: `focusTitle()` untouched
  - routes with `FOCUS_BY_SCREEN` (recipes form, kitchen, nutrition) — no change: kept for path changes
- Files to touch: `core/navigation/focus-arrival.ts` (+ spec), `core/opening/*` (new), the two containers (+ cook spec), `e2e/recipes/journey.spec.ts`, delete the two states files.
- Reuse: `FocusArrival.focusTitle()`, `HttpStatus`/`Status`/`AppError` of `@app/shared-state/core`, `UiButton`/`UiLink`/`UiLoading`; the template is the existing `cook-states.ts`, moved.

### Mend
- Finding (adversary + flow tester, Medium): "Tout afficher" on `/recipes?q=…` → `/recipes` is query-only, `FocusArrival` skips it, the link is removed when the list comes back → focus on `<body>`.
- Approach (general, in `FocusArrival`, covers every screen): on a query-only navigation, note the element that has the focus; while it is still in the page, nothing changes; if the screen removes it (and the focus has not gone elsewhere), put the focus on the heading (`focusTitle()`). Watched with the same MutationObserver + 10 s limit as `focusTitle()`; a new navigation stops it. Focus already on `<body>` at the navigation → unchanged (no new rule).
- Places concerned: `core/navigation/focus-arrival.ts` — change; `focus-arrival.spec.ts` — new case; `e2e/recipes/journey.spec.ts` — the reviewer's reproduction; `chips-field.ts` (removing a chip) — no change: it focuses its field itself before the chip goes.

## Decisions

## Code handoff
read: `epics/sweeps/code-2026-12-04.md` § C-1, § C-4 · `docs/code-ledger/shared.md` · `docs/code-ledger/kitchen.md` · `docs/code-ledger/nutrition.md` · `forge/packs/angular/rules/architecture.md` · `forge/packs/angular/rules/coding-standard.md` · `forge/packs/core/rules/code-discipline.md` · not read: none of § Load — `docs/lessons.md` does not exist (no lessons to list).
- exposes: none to another task (single task). New shared code others may use: `core/opening/opening.ts` → `Opening`, `idFrom`, `openingOf`, `focusOnArrival` / `ArrivalFocus`; `core/opening/opening-states.ts` → `OpeningStates` (`app-opening-states`), `OpeningTexts`.
- What changed:
  - C-1: `FocusArrival.start()` keeps the path of the last screen (`urlAfterRedirects` without `?…`/`#…`); a navigation with the same path is ignored (no focus move, no `stop()`). Path changes behave as before (h1, or nothing on `FOCUS_BY_SCREEN`).
  - C-4: one `OpeningStates` component (template moved from `cook-states.ts` as is; Transloco keys passed in by the container through `OpeningTexts`), one `idFrom`, one `openingOf`, one `focusOnArrival` (the `arrived` flag + effect). `cook-states.ts`, `nutrition-states.ts`, both `idFrom`, both `opening` computeds and both `arrived` flags deleted.
  - AC-6: cook container's id effect closes the ingredients panel.
- assumption: the two looks that differed (kitchen heading `--text-sous-title` + gap `--space-4`; nutrition base h1 `--text-title` + gap `--space-6`) are kept through two CSS custom properties the kitchen container sets (`--opening-title-size`, `--opening-gap`; defaults = nutrition). Measured identical before/after (see Self-check). Unifying the look is a product choice, not this task's.
- assumption: a change of fragment only (`#…`) is not a screen change either (same rule as the query).
- assumption: `focusOnArrival` is created in the constructor after the "open the recipe of the address" effect, so the effects run in the same order as before (re-arm, then focus).
- Reuse decision: searched `idFrom|CookStates|NutritionStates|CookOpening|NutritionOpening|arrived` in `frontend/src` + `e2e` → only the two containers and the two states files; extended nothing else; `recipes/detail` left as the task's Boundary says.
- Follow-up: `recipes/detail/detail-container.ts` + `loading-states.ts` can now use `OpeningStates`/`openingOf`/`focusOnArrival` (task Boundary: idea). Ledger: kitchen C-28 lists `idFrom` in `cook-container.ts` as an export used only there — that part is gone (moved to core, used twice); the rest of C-28 (`cook-view.ts`) untouched, entry left as is. kitchen C-25 cites `cook-states.ts:26` — that line now lives in `core/opening/opening-states.ts:29`. C-1 and C-4 to be marked fixed at close (DoD).
- Backlog picked up: none (the entries whose `where` is in my files are behaviour changes — C-25 — or outside the files I changed — C-28's rest in `cook-view.ts`).

### Mend
read: `review.md` § End review, `task.md`, `notes.md`, `forge/packs/core/personas/code-fix-round.md`, `code.md` · nothing else of § Load re-read (only `FocusArrival` changes).
- exposes: unchanged.
- What changed: `FocusArrival` notes the focused element at `NavigationStart`; on a query-only `NavigationEnd` (`keepFocus()`), the focus stays while that element is in the page; when the screen removes it and the focus has fallen to `<body>` — at once or later, when the data arrives (MutationObserver on `main`, 10 s limit as `focusTitle()`) — the `<h1>` takes the focus. Focus moved elsewhere meanwhile → watching stops. Nothing focused at the start (`<body>`) → unchanged.
- assumption: the rule also applies to `FOCUS_BY_SCREEN` screens on a query-only navigation (kitchen step change): a removed control now gives the h1 instead of `<body>`; a screen that moves the focus itself first is left alone (kitchen e2e green).
- decided for you: browser Back after adding a tag (a query-only history entry) keeps the focus where it is and announces nothing, as built (undo: in `FocusArrival.start()`, treat a `NavigationStart` with `navigationTrigger === 'popstate'` as a screen change → `focusTitle()`).
- Left as follow-up: none.

## Self-check
- Plan written in § Plan before the first product-code edit: yes.
- Baseline before the first edit: `npm --prefix frontend test -- --include kitchen, nutrition, core` → 13 files, 81 tests passed.
- `npm --prefix frontend test` → 32 files, 253 tests passed.
- `npm --prefix frontend run lint` → All files pass linting.
- `node tools/areas-check.mjs` → OK, 273 files, 0 excused imports, exit 0.
- `npm --prefix frontend run build` → bundle generation complete, no error/warning.
- `npm --prefix frontend run e2e -- --trace off` → 23 passed (kitchen 10, nutrition 6, recipes 7 incl. the new one).
- Red proofs: `focus-arrival.spec.ts` on the old `focus-arrival.ts` → "a change of the query only…" fails; the new e2e on the old `focus-arrival.ts` → `Expected "creme brulee", Received "creme"` (C-1 reproduced exactly); AC-6 spec without `panelOpen.set(false)` → fails.
- AC-1: e2e `recipes/journey.spec.ts` "searching with a pause…": `keyboard.type('creme')`, URL `?q=creme`, 800 ms, `keyboard.type(' brulee')` → value `creme brulee`, search box focused, URL `?q=creme+brulee`.
- AC-2: same e2e — tag chosen with ArrowDown/Enter → `?tag=rapide`, combobox focused; Backspace removes it → `/recipes`, combobox focused; category link pressed with Enter → `?category=dessert`, link focused. Spec `focus-arrival.spec.ts` "a change of the query only…" (`?q=`, `?tag=…&tag=…`, `?category=…#top`, back to `/recipes`) → focus stays in the field.
- AC-3: spec `focus-arrival.spec.ts` — `/recipes` → `/recipes/3` → `/recipes/4` puts the focus on each h1; `FOCUS_BY_SCREEN` route (`/cook/7` → `/cook/8`) leaves the focus the screen put; back to `/recipes` → h1. Existing e2e (forms focus their first field, kitchen keeps the focus on step change) green.
- AC-4: `ls kitchen/cook/cook-states.ts nutrition/composition/nutrition-states.ts` → gone; `grep -rn "function idFrom\|function openingOf\|app-.*-states" frontend/src` → `core/opening/opening.ts` (1 each) and `app-opening-states` used by the two containers; kitchen + nutrition specs green without changing their text expectations.
- AC-5: existing cook/nutrition container specs (missing, error + Retry, Quit/Back link, focus on arrival) unchanged and green; new `opening-states.spec.ts` (focus on h1 on arrival and after `again()` + error again, no top link on missing, Retry emits); kitchen and nutrition e2e green. Measured in the running app (dev server :4300, API answered 404 / 500) at 360, 390, 1280 for cook and nutrition: h1 text, font size, focus on h1 and the boxes of every link/button/heading → `diff before.json after.json` identical (base = stashed change).
- AC-6: spec `cook-container.spec.ts` "another recipe in the address (/cook/7 → /cook/8) closes the ingredients panel" → `select` called `[7],[8]`, panel closed.
- UI probe (`run-ui-probe.mjs`, `--block "/api/=500" --block-at-load`): cook 1280 and mobile, nutrition 1280 and mobile → 0 High, 0 Medium, 0 Low, overflow none, focus on h1 "Impossible d'ouvrir la recette.", 0 page errors. Not run with `--scale` (no spacing scale given in project docs I read). Server stopped by its PID.
- Neighbour flows: list search/category/tags/more/open card, kitchen journey (steps, panel, keys, swipe, servings, quit/finish, states), nutrition journey (values, picker, states) — all in the e2e run before (unchanged suite) and after: green.
- Not verified: Prettier is not a project command (untouched files already fail `prettier --check`), not applied. Screen reader not tried (focus target measured instead).
- PASS (ready to be judged).

### Mend
- Plan (§ Plan › Mend) written before the code: yes.
- Baseline `npm --prefix frontend test -- --include src/app/core/navigation` → 4 passed. New spec case on the old code → fails `expected <body> to be <h1>` (the finding, reproduced).
- Reviewer's reproduction, now passing: e2e `recipes/journey.spec.ts` "\"Show all\" on a search without result…": `/recipes?q=zzqqxx-nothing`, focus « Tout afficher », Enter → `/recipes`, 1 card, h1 « Mes recettes » focused. On the old `focus-arrival.ts` → fails (`Received: inactive`).
- `npm --prefix frontend test -- --include src/app/core` → 5 files, 15 tests passed.
- `npm --prefix frontend run e2e -- --trace off e2e/recipes/journey.spec.ts` → 6 passed (AC-1/AC-2 test still green: search, tags, category keep the focus). `e2e/kitchen` → 10 passed (query-only step changes).
- `npm --prefix frontend run lint` → All files pass linting.
- Not run: the whole suite (main runs it); UI probe (nothing visible changed, only the focus target).

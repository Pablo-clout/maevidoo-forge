# Task notes: nutrition/T03

## Orient
- Request: C-5 — séparer les variantes.
- Locations: `IngredientKey.of` (clé sans parenthèses) ; `NameWords.ofIngredient(name, keepBrackets)` ; `FoodMatcher` essaie avec parenthèses puis sans ; `NutritionService.java:60-71` lit le choix avant tout rapprochement ; colonne `ingredient_key VARCHAR(240)` (V4).
- Front : la clé est calculée côté serveur seulement ; seule la simulation e2e la refait.
- Existing flows: écran Valeurs nutritionnelles, choisir/oublier un aliment.

## Plan
Written before the first product-code edit. Baseline: `mvn test -Dtest='app/maevidoo/nutrition/**/*'` → 87 tests, 0 failures.

Approach: the key keeps every current rule and also keeps the words in brackets — `IngredientKey.of` = `NameWords.key(NameWords.ofIngredient(clean(name), true))` (reuse; no new function). No fallback to the bracketless key (Go, task § Notes). No migration: an old key (no brackets) is read as the key of the bracketless name, which is exactly what the new rule gives for that name (AC-6).

Places concerned (`grep -rn "IngredientKey\.\|ofIngredient(\|keyOf"`; `usages.mjs IngredientKey` sees doc uses only):
- `IngredientKey.of` — change (keepBrackets = true) + its doc comment.
- `NutritionService.composition` / `choose` / `forget` (`IngredientKey.of`) — no change: they call `of`, get the new rule.
- `NutritionValidator.validateIngredient` (`IngredientKey.of`: empty → required, > 240 → too_long) — no change: same checks on the new key; a bracket-only name (`(facultatif)`) now has a key instead of `required` (assumption below).
- `NutritionValidator` food search (`NameWords.ofIngredient(q)`, brackets dropped) — no change (food search is out of scope); contract § Food search reworded so it no longer says "same rule as the key".
- `FoodMatcher` (`ofIngredient(name, keepBrackets)`) — no change (non-goal).
- `NameWords.ofIngredient(String)` — no change.
- `docs/api-nutrition.md` § Ingredient name key — change; § Food search — wording only.
- `frontend/e2e/nutrition/api-simulated.ts` `keyOf` — change: keep bracket words; search and `automatic` unchanged.
- Tests: `IngredientKeyTest` (AC-4), `NutritionApiTest` (AC-1, AC-2, AC-3, D1 line « Oeuf (bio) » now its own key), new test for an old key in the table (AC-6).
- `docs/code-ledger/nutrition.md` — C-5 marked at close by main (DoD); reserve entries checked (governed task: no backlog fixes).

## Code handoff
read: `epics/sweeps/code-2026-12-04.md` § C-5 · `docs/api-nutrition.md` § Ingredient name key, § Food search (and § Matching) · `docs/code-ledger/nutrition.md` · `forge/packs/java/rules/architecture.md` · `forge/packs/java/rules/coding-standard.md` · `backlog.mjs show nutrition/T01` · not read: Angular packs — left out by § Load (only the e2e simulation changes on the front). `docs/lessons.md` does not exist.
exposes: none new — `IngredientKey.of(name)` keeps its signature; its result now keeps the words in brackets.

What changed:
- `backend/.../nutrition/business/IngredientKey.java` — `of` = `NameWords.key(NameWords.ofIngredient(clean(name), true))`; doc comment states the rule, no fallback, how an old key reads.
- `docs/api-nutrition.md` — § Ingredient name key: words in brackets kept, examples, no fallback either way, old keys = key of the plain name. § Food search: reworded only ("the words rule of the key, except that text in brackets is dropped") — behaviour unchanged.
- `frontend/e2e/nutrition/api-simulated.ts` — `split`/`ingredientWords` take `keepBrackets` (default false); `keyOf` keeps brackets. Search and `automatic` unchanged.
- Tests: `IngredientKeyTest` (+2 tests: bracket words, required/too_long on the new key); `NutritionApiTest` (+4 tests: AC-1, AC-2, AC-3, AC-6; the D1 line « Oeuf (bio) » now expects `automatic` — the intended change of meaning).
- No migration, no data rewrite (task § Notes, C-6). `backend/data` untouched.

assumption: a name made only of a bracket (`(facultatif)`) now has a key (`facultatif`) and is accepted by `PUT/DELETE /choices` instead of `required` — follows from "brackets kept as words" (AC-4); the food search still answers `required` for it (C-31 untouched).
assumption: "the longest key" boundary — with a bracket the key gets a separator, so 240 is only reachable without brackets; the 240 case stays covered by `theLongestNameIsAKey`.
Backlog picked up: none (governed task). C-5 to be marked fixed by main at close (DoD). Note for C-31: its `(facultatif)` → `required` part no longer holds for choices (still holds for the search).
Follow-up: none.

## Self-check
Plan written before the first product-code edit: yes (notes § Plan; tests written and seen red — 6 failures for the right reason — before `IngredientKey` changed).
Places concerned: `grep -rn "IngredientKey\.\|ofIngredient(\|keyOf" backend/src frontend` → 3 `IngredientKey.of` callers in `NutritionService`, 1 in `NutritionValidator` (no change: they call `of`), `NutritionValidator` search + `FoodMatcher` (no change: out of scope), `keyOf` ×3 in the simulation (changed via `keyOf`).
Commands:
- baseline `mvn test -Dtest='app/maevidoo/nutrition/**/*'` → 87 tests, 0 failures.
- `mvn -q -f backend/pom.xml verify` → exit 0, 237 tests, 0 failures, 0 errors.
- `npm --prefix frontend run e2e -- --trace off e2e/nutrition` → 6 passed (port 4200 free before and after).
- `npm --prefix frontend run lint` → All files pass linting.
- `npm --prefix frontend test` — not run: no file under `frontend/src` changed (only `e2e/nutrition/api-simulated.ts`, compiled and run by Playwright above).
- UI probe — not run: nothing visible changed (no screen, no text).
AC-1: `NutritionApiTest.aChoiceForAVariantHoldsForThatVariantOnly` — PUT « farine (T110) » → 9410; composition: « farine (T110) », « Farines (t110) », « la farine (T110) » chosen 9410; « farine (T45) » 9440, « farine » / « Farines » / « de la farine » 9436 automatic; stored key `farine t110`; DELETE by « Farines (t110) » forgets it. Green.
AC-2: `NutritionApiTest.aChoiceForThePlainNameLeavesTheVariants` — PUT « farine » → « farine », « Farines », « de la farine » chosen; the three T110 spellings 9436 and « farine (T45) » 9440 automatic. Green.
AC-3: `NutritionApiTest.withoutAChoiceEachFlourKeepsItsAutomaticMatch` (« farine (T45) » → 9440, « farine » → 9436, all automatic) + `FoodMatcherTest` (10) + `compositionOfACake` unchanged and green.
AC-4: `IngredientKeyTest.oneKeyForTheSpellingsOfAName` (cleaning, fold, articles, plural, marks only → empty), `theWordsInBracketsAreKept` (« FARINE ( T110 ) » → `farine t110`, open bracket, `(facultatif)`, `( )` → empty), `emptyAndTooLongKeys` (`()`, `(\u0301)` → required; 120 hangul with a bracket → too_long; 237-char key accepted) + API `marksOnlyAreRequired`, `aKeyLongerThanTheColumnIsTooLong`, `theLongestNameIsAKey`. Green.
AC-5: diff of `docs/api-nutrition.md` § Ingredient name key (+ § Food search wording) and `frontend/e2e/nutrition/api-simulated.ts` `keyOf`; e2e nutrition 6 passed.
AC-6: `NutritionApiTest.aKeyStoredBeforeTheChangeHoldsForThePlainName` — row `farine`→9410 inserted as before the change; composition 200, « farine », « Farines », « de la farine » chosen, the variants automatic; PUT « Farines » replaces it (one row, 9436), DELETE « farine » removes it. No migration added; the app context starts on the same schema (all Spring tests green).
Neighbour flows: choose / forget a food on the nutrition screen — e2e `journey.spec.ts` AC-8 and AC-5 green after; not run before the change (backend nutrition suite was the baseline), and not walked by hand in the running app.

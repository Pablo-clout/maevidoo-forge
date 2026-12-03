# Task notes: nutrition/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- filled by main at planning -->
- Request (one line): composition nutritionnelle d'un plat depuis ses ingrédients, Ciqual, rapprochement automatique corrigeable — côté API
- code_root: backend/ (+ tools/ pour l'import)
- Briefs / visual refs read: docs/vision.md, cartes de décision de Pablo (2026-12-03), docs/api-nutrition.md (écrit au plan)
- Locations: backend/src/main/java/app/maevidoo/recipes/ — modèle de zone (controller, validator, error code) · common/ — erreurs, PageQuery/PageResult, ErrorHandler · resources/db/migration (V1 SQL ; 2 et 3 sont des JavaMigration de recipes → prochaine version 4) · test/java/app/maevidoo/ZoneBordersTest.java (ZONES = recipes)
- Already exists? / reuse candidates: rien sur la nutrition ; TextFold (recipes.data) → common ; limites d'un ingrédient dans RecipeValidator
- Existing flows on the screen or module touched: l'API des recettes (CRUD, liste, tags) — inchangée sauf l'import de TextFold
- Recommended location for new work: app.maevidoo.nutrition.{api,business,data,service} ; resources/nutrition/ (ciqual-2025.csv, unités, pièces, aliments par défaut) ; tools/ciqual-import.mjs
- Navigation gaps: aucun
- Questions for Align: posées (4 cartes) ; « ingrédients sans poids » en attente → recommandé construit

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
  1. `tools/ciqual-import.mjs` (Node built-ins: zip central directory + `zlib.inflateRawSync`, shared strings, sheet1 cells G,H,K,O,Q,S,R,AF,AA,AX) → `backend/src/main/resources/nutrition/ciqual-2025.csv` (RFC 4180, header `code,name,energyKcal,protein,carbohydrates,sugars,fat,saturatedFat,fibre,salt`, source order, LF, decimal point).
  2. Move `TextFold` to `common.business` (recipes imports updated); move the JS-like `trim` and the inner-space reduction of `RecipeValidator` to `common.business.InputText` (recipes calls it) so that nutrition reuses them instead of copying.
  3. `nutrition.data`: `CiqualTable` (CSV loaded once at start-up, `Nutrient` columns, `CiqualFood`), `NutritionDataFiles` (units, pieces, default foods: small CSV files in `resources/nutrition/`), `IngredientChoiceEntity` + repository, migration `V4__nutrition_ingredient_choice.sql`.
  4. `nutrition.business`: `IngredientKey` (choice key + match words), `FoodMatcher` (chosen → default list → word-prefix rule → none), `WeightEstimator` (units/pieces → exact/estimated/unknown), `CompositionCalculator` (BigDecimal sums, rounding at output), `NutritionValidator` (contract limits), `FoodSearch`, `NutritionService` (use cases, `@Transactional`).
  5. `nutrition.api`: records/enums of the contract; `nutrition.service.NutritionController` (4 routes).
  6. Tests: import (Java, CSV lines + 3 foods), unit tests (weights, matcher, key), API tests (composition, choices, foods, invalid input), migration on an empty base; `ZoneBordersTest` gets `nutrition`.
- Files to touch: `tools/ciqual-import.mjs`; `backend/src/main/resources/nutrition/*` (csv ×4 + README); `common/business/TextFold.java` (moved), `common/business/InputText.java` (new); recipes: `RecipeValidator`, `RecipeFilter`, `RecipeService`, `TitleSortKey`, `SearchText`, `TagEntity`, `RecipeRepository`/`RecipeSpecifications` (javadoc links) — imports only; `nutrition/**`; `db/migration/V4__nutrition_ingredient_choice.sql`; `messages.properties`; `ZoneBordersTest`.
- Places concerned (TextFold, found by `grep -rn TextFold backend/src`): RecipeService change · RecipeFilter change · TitleSortKey change · SearchText change · TagEntity change · RecipeRepository change (javadoc link) · RecipeSpecifications change (javadoc link). `RecipeValidator.trim` users: RecipeValidator, RecipeFilter, RecipeService → change (call `InputText.trim`). Tests: none import TextFold or trim → no change.
- Reuse: `PageQuery`, `PageResult`, `InvalidInputException`/`FieldError`/`FieldCode`, `ErrorHandler` (no new error code: only `invalid_input`), `TextFold`, `InputText` (ex `RecipeValidator.trim`/inner spaces). Limits of an ingredient: same numbers as `RecipeValidator`, restated in `NutritionValidator` (a zone cannot import another).

### Mend
- Merged `claude/project-thread-vdq9nj` (T02, review, amended contract). Steps: R7 move `TextFold` → `common.data`, `LayerBordersTest` back to BASE, `TextFoldTest` · D1/R4/R6/R12 `NameWords` gains `ofIngredient(name, keepBrackets)`, `accentKey`, `searchText`; `IngredientKey` = matcher key; `FoodSearch` on it · D2/R3 `FoodMatcher`: full name then without brackets; default lookup with accents first, then folded (a folded key two defaults share is dropped), code `-` = no food · D3 `WeightEstimator.estimate(…, fallback)` · R5/R6/R11 `NutritionValidator` (key empty/too long, control chars, lone surrogates) · R10 `MERGE` upsert + one retry in its own transaction · R1/R2/R3/R9 data rows · R8 `IngredientLimitsTest`.

## Decisions
<!-- Only real ones — a choice a future reader could not guess from the code. The close keeps three at most. -->
- [date] decision — why

## Failed approaches
<!-- Only when something was tried and dropped. -->
- [date] tried — failed because

## Code handoff
<!-- Leave out the lines that do not apply. The mend appends a `### Mend` block: what each finding became (fixed · decided for you: … (undo: …) · for the owner · disputed: both sides · left as follow-up). -->
### Build — 2026-12-03
- **Deviation (read first):** `app.maevidoo.common.business.TextFold` (the shared shape) breaks `LayerBordersTest.dataUsesOnlyApi` as written: `recipes.data` (`TitleSortKey`, `SearchText`, `TagEntity`) folds with it, and `app.maevidoo..business..` matches `common.business`. Measured: the unchanged test fails with 3 violations once TextFold is moved. Kept the shape and narrowed the rule: `data` may use `TextFold` and nothing else of a `business` layer (`LayerBordersTest`, its javadoc says so). Undo: move TextFold elsewhere and revert the test.
- read: forge/packs/java/rules/architecture.md, forge/packs/java/rules/coding-standard.md, docs/api-nutrition.md, docs/api-recipes.md (§ Limits, Java packages, migrations), backend/src/main/java/app/maevidoo/recipes/ (controller, validator, error code, service, filter, data), common/ (ErrorHandler, PageQuery, PageResult, error types), ZoneBordersTest, LayerBordersTest, MessagesTest · not read: forge/packs/java/rules/library-first.md — left out by § Load (no new library: CSV read by hand, import in Node built-ins)
- exposes: `POST /api/nutrition/composition`, `GET /api/nutrition/foods?q=&page=&size=`, `PUT /api/nutrition/choices`, `DELETE /api/nutrition/choices?ingredient=` — exactly as `docs/api-nutrition.md` (not edited); `app.maevidoo.common.business.TextFold`; `app.maevidoo.common.business.InputText` (`trim`/`clean`, ex `RecipeValidator.trim`)
- Summary:
  - `tools/ciqual-import.mjs` (Node built-ins: zip central directory + `inflateRawSync`, shared strings, first sheet via the workbook relationships; header cells checked, every value checked against `-`/`traces`/`< x`/number, codes numeric and unique) → `backend/src/main/resources/nutrition/ciqual-2025.csv` (3 484 foods, 304 kB, workbook order, LF, RFC 4180 quoting).
  - Zone `app.maevidoo.nutrition`: `api` (records/enums of the contract), `data` (`CiqualTable` and `NutritionFiles` loaded once at start-up from `resources/nutrition/`, `CsvFile`, `IngredientChoiceEntity`/`Repository`), `business` (`NameWords`, `IngredientKey`, `FoodMatcher`, `WeightEstimator`, `CompositionCalculator`, `NutritionValidator`, `FoodSearch`, `NutritionService`), `service` (`NutritionController`). Only error code used: `invalid_input` (and `unreadable_request` from common); field codes from `FieldCode`; 14 new `error.nutrition.*` keys in `messages.properties`.
  - Migration `V4__nutrition_ingredient_choice.sql` (`ingredient_key VARCHAR(240)` primary key — 120 characters may double once folded, `food_code VARCHAR(10)`).
  - Data files written by hand: `default-foods.csv` (149 names → 108 foods), `units.csv` (47 spellings), `pieces.csv` (30 foods), `README.md` with the Ciqual attribution. The start-up fails if a default or piece code is unknown or two units read alike.
  - Recipes: imports of `TextFold` now from `common.business`; `RecipeValidator.trim` and the inner-space rule moved unchanged to `common.business.InputText` (callers updated), so the nutrition zone reuses them instead of copying them.
- Assumptions:
  - assumption: CSV values use a decimal point (`49,9` → `49.9`, `< 0,5` → `< 0.5`, `<⏎9,99999` → `< 9.99999`); the markers `-`, `traces`, `<` are kept — the Java side parses without a locale. Names: line breaks → one space, then trimmed (one name ends with a no-break space); inner double spaces kept as in Ciqual.
  - assumption: "oeuf" → 22000 `Oeuf cru` (Ciqual 2025 spells it "Oeuf cru", not "Oeuf, cru"); the AC-4 test checks that name.
  - assumption: a line whose food is `none` keeps the weight its unit gives (`exact` for 100 g) but `grams: null` (not counted, in `uncounted`); a piece without food is `unknown`.
  - assumption: `ingredients[].name` comes back exactly as sent (contract: "as sent"); matching and keys use the cleaned name.
  - assumption: `foodCode` null, blank or unknown → `format` (the contract names only `format` for it); `ingredient` blank → `required`, > 120 → `too_long` (PUT and DELETE).
  - assumption: `/foods` reports the `q` and `page`/`size` errors together (the recipes list reports page errors first, alone).
  - assumption: a chosen code no longer in the table (a new Ciqual version) falls back to the automatic match.
  - assumption: "raw" = a food name holding the word `cru`/`crue` (plural tolerated), anywhere in the name.
  - assumption: plural tolerance = a final `s`/`x` dropped from every word of 3+ letters, on both sides of a comparison.
  - assumption (piece weights, g): oeuf 50, blanc 30, jaune 18, oignon 100 (rouge, jaune 100), échalote 30, ail 5 (one clove), tomate 120, tomate cerise 15, pomme de terre 150, carotte 100, courgette 200, aubergine 250, poivron 150, poireau 150, concombre 300, champignon 20, citron 100, citron vert 60, orange 150, pomme 150, poire 150, banane 120, fraise 15, avocat 150, yaourt 125, mozzarella 125, filet de poulet 150, steak haché 100.
  - assumption (unit weights, g): c. à soupe 15, c. à café 5, pincée 0.5, gousse 5, bouquet 40, botte 250, brin 1, branche 5, feuille 1, noix 15, noisette 5, poignée 30, tranche 30, verre 200, tasse 250, bol 300, sachet 10, pot 125, cube 10, carré 5; volumes 1 g/ml.
  - assumption (defaults, the owner may correct on screen): farine → T55 (9436), beurre → doux 80 % (16400), lait → demi-écrémé (19033), crème/crème fraîche → 30 % épaisse (19410), crème liquide → 30 % fluide (19417), sucre/sucre glace → sucre blanc (31016), huile → tournesol, huile d'olive → vierge extra (17270), sel → non iodé (11017), chocolat → noir à pâtisser (31085), levure → chimique (11046), riz → blanc cru, pâtes → sèches crues, lentille/pois chiche → secs; full list in `default-foods.csv`.
- Left as follow-up:
  - `docs/api-recipes.md` § Java packages still names only `common` and `recipes` and says `data` uses only `api`: not edited (recipes contract, outside this task's Touches) — one line for the plan.
  - The ingredient limits (name 120, quantity, unit 20) are restated in `NutritionValidator` (a zone cannot import `RecipeValidator`); moving them to `common` would remove the copy.
  - Two simultaneous first PUTs for the same new name could hit the primary key (500); one cook, not handled.
- Blocking questions: none

### Mend
- R1 fixed — defaults: bouillon → 25909 (prêt à consommer), bouillon de volaille/poule/poulet → 25947, de boeuf → 25930, de légumes → 25948 (all « reconstitué »), café → 18004 (prêt à boire), café soluble → 18005, thé → 18020, thé vert/noir, tisane → infusés. `cube` unit kept (10 g); « cube de bouillon » / « bouillon cube » as a name → 11174 déshydraté, piece 10 g.
- R2 fixed — defaults: lasagne, spaghetti, tagliatelle, macaroni, coquillette, penne, vermicelle → 9810; nouille(s) (chinoises) → 9863; vermicelle de riz → 9900; confiture → 31006 (fruits, aliment moyen); vin → 5210 (aliment moyen); sirop → 18017 (à diluer). `FoodMatcherTest.commonNamesAreNotPreparedDishes` walks 35 common names against « préemballé » / « fait(e) maison ».
- R3 fixed — `pâté`/`pâtés`/`pâté de campagne` → 8211; `pâte` → code `-` (no food). Needed a default lookup with accents first (`NameWords.accentKey`): `pâte`, `pâtes`, `pâté` all fold to `pate`. Typed without accents (« pates ») it falls to the prefix rule → dry pasta.
- R4 fixed (and R12) — `/foods` words by `NameWords.ofIngredient` (articles, brackets, plural), foods searched in `NameWords.searchText` (folded, singular, brackets kept); the private spaces regex is gone. « œufs » → 22000 listed, « des oeufs crus » → 22000 first, « farine (T45) » → flours.
  - disputed: « crème fraîche » and « sucre semoule » still give 0 — no Ciqual 2025 name holds both words (`grep` on the CSV: 0 rows), and the amended contract lists a food only when each word is in its name. Showing the default food of the query on top would be a rule the contract does not have; built: the contract as amended. For the owner: add « the default food of `q` first » to § Food search if wanted.
- R5 fixed — key > `IngredientChoiceEntity.KEY_LENGTH` (240) → 400 `too_long` on `ingredient` (PUT and DELETE), message `error.nutrition.ingredient.key_too_long`.
- R6 fixed — `q` with no word left → `required`; a choice name whose key is empty → `required` (`error.nutrition.ingredient.no_word`); composition skips empty keys in the choice lookup.
- R7 fixed — `app.maevidoo.common.data.TextFold`; `LayerBordersTest` identical to BASE (`git diff 1e767e9` empty); `TextFoldTest` added.
- R8 fixed — `backend/src/test/java/app/maevidoo/IngredientLimitsTest.java` (reflection: the 7 limits equal `RecipeValidator`'s; `KEY_LENGTH` = 2 × `NAME_MAX`), comments on both sides.
- R9 fixed — `units.csv`: cuillerée à soupe/café 15/5, cuil. à soupe/café 15/5, cuillère/cuillerée à dessert 10, cuillère/cuillerée alone 10, boîte/boite 400, morceau 20, filet 5.
- R10 fixed — `IngredientChoiceRepository.upsert` (standard SQL `MERGE`, H2 and PostgreSQL 15+); `choose` is no longer `@Transactional`: each write runs in a `TransactionTemplate`, and a `DataIntegrityViolationException` (both inserted at once) retries once, which updates.
- R11 fixed — `NutritionValidator.isText`: a control character other than whitespace, or an unpaired surrogate → `format` on `ingredients[i].name`, `ingredients[i].unit`, `ingredient`, `q`. Recipes unchanged.
- D1 built — choice key = matcher key (contract § Ingredient name key). Existing rows keyed the old way (`oeufs`) would no longer be found — no release yet, so no data migration (for the owner if a dev database matters).
- D2 built — `FoodMatcher.match`: full name (brackets kept as words) then without brackets, each: defaults (accents, folded) then prefix.
- D3 built — chosen food without piece weight → piece weight of the automatic match.
- exposes: unchanged routes; renamed: `app.maevidoo.common.business.TextFold` → `app.maevidoo.common.data.TextFold`.
- decided for you: a lone `cuillère`/`cuillerée` = 10 g (between café 5 and soupe 15), `boîte` = 400 g (standard 4/4 tin), `morceau` = 20 g, `filet` = 5 g (undo: the rows of `units.csv`).
- decided for you: `bouillon` alone → pot-au-feu prêt à consommer (25909) (undo: its row in `default-foods.csv`).
- Left as follow-up: unit `cube` + name `bouillon` counts 10 g of reconstituted stock (≈ 0 salt); a cube is really dehydrated — choosing the food by the unit is a rule nobody asked for (for the owner).

## Self-check
<!-- PASS = the author's claim that the work is ready for the end review — not a verdict. The mend appends `### Mend` with the tests run and the reviewer's reproduction, now passing. -->
### Build — PASS
- Plan written before the first code edit: yes (before `tools/ciqual-import.mjs` and any Java change)
- Commands run:
  - before: `JAVA_HOME=/opt/jdk25 mvn -q -f backend/pom.xml verify` → green (rc 0)
  - `node tools/ciqual-import.mjs` twice (from the repo root and from `/tmp`) + `cmp` → identical; "3484 foods"; every cell cross-checked against openpyxl (3 484/3 484 rows equal)
  - end: `JAVA_HOME=/opt/jdk25 mvn -q -f backend/pom.xml verify` → rc 0, 170 tests, 0 failures, 0 errors
  - `node tools/areas-check.mjs` → OK (0 imports between zones excused)
  - `npm --prefix frontend test` / `lint`: not run — no frontend file touched (T02's side)
  - test bite: raw preference removed from `FoodMatcher` → `FoodMatcherTest` red (`navets` expected 20064), restored → green; the unchanged `LayerBordersTest` is red with TextFold in common (3 violations) → rule narrowed (see handoff)
- AC evidence:
  - AC-1: import run twice + `cmp` identical; `CiqualTableTest` (3 485 lines = header + 3 484, header, values of 9436 / 16400 / 31016, `< 0.13` → 0, line break → space, `-` → absent)
  - AC-2: `NutritionApiTest.compositionOfACake` (250 g farine, 100 g sucre, 2 oeufs, 1 pincée sel, 1 c. à soupe huile d'olive, 1 bouquet persil, 4 portions; every total/perServing value and `complete` recomputed from the CSV read by the test; by hand 1 566 kcal, 391 per serving); `linesNotCounted`; `aMissingValueMakesTheNutrientIncomplete`
  - AC-3: `WeightEstimatorTest` (18 unit cases incl. `c. à soupe`, `cuillères à soupe`, `cs`, `càs`, `CàS`, kg/mg/cl/dl/l; pieces for eggs; 4 unknown cases), `NameWordsTest.unitKeysForgiveDotsCaseAccentsAndPlurals`
  - AC-4: `FoodMatcherTest` (`oeufs` → Oeuf cru, `Farine` → 9436, `quinoa` → 9340 « Quinoa, cru », `zzz` → none; articles, parentheses, plurals; raw, then shortest, then code)
  - AC-5: `NutritionApiTest.aChoiceIsKeptForEveryRecipeUntilForgotten` (PUT → POST `chosen` → PUT replaces → DELETE `ŒUFS` 204 → POST `automatic` → DELETE again 204), `choiceErrors` (unknown code → 400 `foodCode`/`format`), `theLongestNameIsAKey`; `IngredientChoiceMigrationTest` (empty H2, Flyway → version 4, table and primary key)
  - AC-6: `NutritionApiTest.foodSearch`, `foodSearchOrder`, `foodSearchErrors` (absent/blank → `required`, 101 → `too_long`, 100 ok, `size=0` reported with `q`, `page=abc` → `format`)
  - AC-7: `NutritionInvalidInputTest` (14 parameterized cases, `list_too_long`, limits accepted, several fields at once, unreadable body)
  - AC-8: packages `nutrition.{api,business,data,service}`; `ZoneBordersTest` (ZONES = recipes, nutrition; `classesAreImported` checks nutrition) and `LayerBordersTest` green in `mvn verify`; `MessagesTest` green (every `error.nutrition.*` key exists); `areas-check` OK; no human-readable French text in Java (keys only; `IllegalStateException` texts for a broken data file are English developer diagnostics)
- Neighbour flows used in the running app: `spring-boot:run` on port 18081 (in-memory H2): `GET /api/recipes` → 200 empty page; `POST /api/nutrition/composition` (farine g, œufs, lait cl, sucre c. à soupe) → 200, 1 240 kcal; `GET /api/nutrition/foods?q=beurre&size=3` → 3 butters of 62; server stopped by port. Recipe search, sort and validation held by the existing recipes tests, all green after the TextFold/trim move.
- UI probe: n/a — no UI touched

### Mend
- Commands: `JAVA_HOME=/opt/jdk25 mvn -q -f backend/pom.xml verify` → rc 0, 193 tests, 0 failures, 0 errors · `node tools/areas-check.mjs` → OK (0 excused) · `git diff 1e767e9 -- LayerBordersTest.java` empty · `docs/api-nutrition.md`, `review.md` untouched.
- Reproductions now passing:
  - R1 `FoodMatcherTest.liquidsAreReadyToDrinkOrReconstituted` (bouillon de volaille → 25947 reconstitué, café → 18004, thé → 18020)
  - R2 `FoodMatcherTest.commonNamesAreNotPreparedDishes` (lasagnes → 9810, nouilles → 9863, confiture → 31006, vin → 5210, sirop → 18017; 35 names, none préemballé/fait maison)
  - R3 `FoodMatcherTest.pateIsNotPasta` (pâté → 8211, Pâtes → 9810, pâte → none)
  - R4 `NutritionApiTest.foodSearch` (« œufs » lists 22000, « des oeufs crus » → 22000 first, « farine (T45) » → farines)
  - R5 `NutritionApiTest.aKeyLongerThanTheColumnIsTooLong` (120 × « 각 » → 400 `too_long`, PUT and DELETE)
  - R6 `NutritionApiTest.marksOnlyAreRequired` (`q=\u0301\u0301` → 400 `required`; PUT « \u0301 » → 400 `required`, no row)
  - R7 `LayerBordersTest` (BASE) + `TextFoldTest` green
  - R8 `IngredientLimitsTest` green
  - R9 `WeightEstimatorTest.knownUnits` (cuillerées à soupe, cuil. à café, cuillère à dessert, cuillère, boîte, boite, morceaux, filet)
  - R10 `NutritionApiTest.simultaneousFirstChoicesOfOneName` (8 parallel PUTs → all 200, one row)
  - R11 `NutritionApiTest.controlCharactersAndLoneSurrogatesAreRefused` (NUL, U+0007, lone U+D800 → `format`; emoji and inner tab accepted)
  - D1 `IngredientKeyTest` + `aChoiceIsKeptForEveryRecipeUntilForgotten` (« d'oeuf », « Oeuf (bio) » → `chosen`)
  - D2 `FoodMatcherTest.bracketsAreTriedFirstThenLeftOut` (farine (T45) → 9440, Farine (bio) → 9436, lait (entier) → 19016)
  - D3 `WeightEstimatorTest.aChosenFoodWithoutPieceWeightTakesTheOneOfTheAutomaticMatch`; API: duck egg chosen, « 2 oeufs » → 100 g `estimated`
- UI probe: n/a — no UI touched

## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:

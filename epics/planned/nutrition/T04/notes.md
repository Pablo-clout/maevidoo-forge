# Task notes: nutrition/T04

## Orient
- Locations: voir le registre `docs/code-ledger/` de la zone (lignes et vérifications) et les idées citées dans Goal.

## Plan
Écrit avant le premier changement de code produit. Tests de la zone verts au départ (back nutrition `exit 0`, front nutrition 39/39).

1. Données : `nutrition/note-words.csv` (mots de note : facultatif, optionnel, environ, pour, selon, au goût…) et `nutrition/unit-foods.csv` (aliment compté pour un nom écrit avec une unité : bouillon + cube → bouillon déshydraté) ; `NutritionFiles` les lit (lecture statique des mots de note et des unités : la clé est calculée par des fonctions statiques).
2. `NameWords` : avec parenthèses gardées (clé, rapprocheur, clé à accents), une parenthèse est une note — et laissée de côté — quand elle contient un mot de note, ou une quantité suivie d'une unité de `units.csv` (« 200 g », « 1 c. à soupe », « 200g ») ; un nom sans mot hors parenthèses n'a aucun mot (AC-1, AC-2). Le nom des aliments Ciqual (`searchText`, `of`) n'est pas touché.
3. `FoodMatcher` : `byDefault(name)` (la liste par défaut seule) et `match(name, unit)` (l'aliment par unité d'abord) ; `FoodSearch` : aucune trouvaille par mots → l'aliment par défaut du nom (AC-4) ; `NutritionService` : `match(name, unit)` (AC-5).
4. Contrat `docs/api-nutrition.md`, javadoc d'`IngredientKey` (la clé repliée, pas « la première clé »), README des données (AC-8).
5. Front : `searchText` coupe sans casser un emoji (graphèmes) ; `prefillText` (nom sans mot hors parenthèses → recherche vide, pas d'appel refusé) (AC-2/C-31) ; `isGramUnit` comme `units.csv` (AC-7/C-33) ; vue : valeur incomplète à 0 → « — » (AC-3) ; conteneur : un jeton par ouverture du sélecteur (AC-6/C-32).
6. Simulation e2e (`frontend/e2e/nutrition/api-simulated.ts`) : notes, nom vide, repli par défaut de la recherche.

Ce qui est concerné (grep `IngredientKey.\|ofIngredient\|accentKey\|NameWords.` dans `backend/src/main`, `searchText\|GRAM_UNITS\|hasIncomplete` dans `frontend/`) :
- `IngredientKey.of` (NutritionService ×3, NutritionValidator) — change (via NameWords)
- `NameWords.ofIngredient(name, true)` (IngredientKey, FoodMatcher ×2) — change
- `NameWords.ofIngredient(q)` (NutritionValidator.validateQuery, parenthèses ôtées) — no change : un nom tout en parenthèses n'a déjà aucun mot
- `NameWords.accentKey(name, true)` (FoodMatcher) — change ; `accentKey(…, false)` — no change
- `NameWords.searchText`, `NameWords.of` (noms Ciqual) — no change : « (pour pains) » est le nom d'un aliment, pas une note
- `NameWords.unitKey` (WeightEstimator) — no change, réutilisé pour les unités des notes
- `FoodMatcher.match` (NutritionService ×2) — change (unité pour l'aliment compté ; le repli « poids de pièce » garde `match(name)`)
- front `searchText` (facade.search, container.openPicker) — change ; `GRAM_UNITS` (vue) — change ; `hasIncomplete` (vue) — no change de la fonction, la vue compte les valeurs inconnues à part
- simulation e2e `keyOf`, `search` — change

## Code handoff
read: docs/code-ledger/nutrition.md (C-30 à C-34) · docs/api-nutrition.md · backend/src/main/resources/nutrition/README.md · forge/packs/java/rules/coding-standard.md · forge/packs/angular/rules/coding-standard.md · `backlog.mjs show nutrition/T03` · not read: packs d'architecture — exclus par § Load (pas de nouveau module) ; docs/lessons.md absent ; docs/ui-canon.md absent (probe lancé sans `--scale`).
loaded during the work: les six idées citées dans Goal (supprimées par 3a4cc4d, lues par `git show 3a4cc4d^:epics/ideas/…`) — pour le sens exact de chaque décision.

exposes: aucune autre tâche n'en dépend (§ Touches : alone). Nouveaux noms : `FoodMatcher.match(name, unit)`, `FoodMatcher.byDefault(name)`, `NameWords.withoutNotes`, `NutritionFiles.unitFoods()/readUnits()/readNoteWords()`, `UnitFood` ; front `isUnknown`, `prefillText`, `isGramUnit` (index du domaine composition) ; clés fr.json `nutrition.unknownValue`, `nutrition.unknownValueLabel`.

Ce qui change :
- Back — clé de choix (AC-1/AC-2) : `NameWords.withoutNotes` laisse de côté une parenthèse qui contient un mot de `note-words.csv` (suite de mots pour « au goût ») ou une quantité suivie d'une unité de `units.csv` (« 200 g », « 200g », « 1 c. à soupe », « 1,5 l ») ; un nom sans mot hors parenthèses n'a aucun mot. Appliqué à la clé, au rapprocheur et à la clé à accents ; pas aux noms Ciqual ni à la recherche (qui ôtait déjà les parenthèses).
- Back — recherche (AC-4) : `FoodSearch` sans trouvaille par mots → l'aliment par défaut de `q` (`FoodMatcher.byDefault`, liste par défaut seule, « pâte » `-` exclu).
- Back — cube (AC-5) : `unit-foods.csv` (nom + unité → code) lu avant la liste par défaut par `FoodMatcher.match(name, unit)` ; le poids reste celui de `units.csv` (cube 10 g) ; le choix du cuisinier gagne toujours.
- Contrat `docs/api-nutrition.md` (§ Ingredient name key, Food search, Matching, Values), javadoc d'`IngredientKey` (« la clé repliée », plus « la première clé »), README des données (AC-8).
- Front : `searchText` coupe par graphèmes ≤ 100 unités UTF-16 ; `prefillText` (nom sans mot hors parenthèses → recherche vide, aucun appel) ; le dépôt crée la requête dans `defer` : un texte que l'adresse ne peut porter rejette avec une AppError au lieu de lever (c'était la cause de l'« attente infinie » de C-31 : `URIError` synchrone après `startFoods`) ; `isGramUnit` lit les unités comme `units.csv` (C-33) ; la vue écrit « — » + « inconnu » (lecteur d'écran) pour une valeur incomplète à 0, sans astérisque, et la note de l'astérisque n'apparaît que pour une valeur qui en porte un (AC-3) ; le conteneur compte les ouvertures/fermetures du sélecteur et un enregistrement n'agit que sur son sélecteur (C-32). `hasIncomplete` supprimé (plus utilisé).
- Simulation e2e : notes, nom vide (PUT/DELETE 400), repli par défaut de la recherche, cube de bouillon ; un e2e nouveau dans `journey.spec.ts`.

assumption: « sans aucune donnée » (AC-3) est lu côté écran comme `complete: false` et `value` 0 — le contrat `Amount` ne change pas ; une valeur partielle qui s'arrondit à 0,0 par portion s'affiche aussi « — ».
assumption: une parenthèse « (70 %) », « (2 gros) » reste une variante (pas d'unité de `units.csv` après le nombre).
assumption: `cube` de « bouillon » (sans précision) → « Bouillon de volaille, déshydraté » (11174), le même aliment que « cube de bouillon » dans `default-foods.csv` ; bœuf → 11001, légumes → 11041, pot-au-feu → 25970.
assumption: AC-4 pris à la lettre — l'aliment par défaut n'est ajouté que si les mots ne trouvent rien.
follow-up: le registre (C-31, C-32, C-33) est à marquer à la clôture (DoD) — non touché ici (tâche governed : pas de backlog picked up). C-34 en partie réglé (`hasIncomplete` mort retiré ; `clearChoice`, `estimate` à 3 arguments, `failed` local restent).

## Self-check
Plan écrit et enregistré avant le premier changement de code produit (tests de la zone lancés avant : verts).

Commandes (sur le travail fini) :
- `mvn -f backend/pom.xml verify` → exit 0, 326 tests, 0 échec.
- `npm --prefix frontend test` → 33 fichiers, 334 tests verts. `npm --prefix frontend run lint` → « All files pass linting ». `npm --prefix frontend run build` → bundle généré. `node tools/areas-check.mjs` → OK.
- e2e nutrition (`playwright.local.config.ts` sur 4320, supprimé ensuite) → 7/7 verts, dont le nouveau.
- Tests vus rouges sans le correctif : test du dépôt (URIError: URI malformed), test conteneur C-32 (ancienne garde `pickedIndex() === null`) ; l'ancien test d'`IngredientKey` affirmait « (facultatif) » → « facultatif ».

- AC-1: `IngredientKeyTest.theNotesInBracketsAreLeftOut` (pour, facultatif, environ 200 g, selon, au goût, optionnel, 50g, 1 c. à soupe, 1,5 l ; T45, 70 % restent) ; API `aNoteInBracketsSharesTheChoiceOfThePlainName` (PUT « beurre (pour le moule) » → clé `beurre`, vaut pour « Beurre (environ 10 g) », « beurre (facultatif) », pas pour « beurre (doux) ») ; `note-words.csv` contient la liste demandée (`NutritionFilesTest.noteWords`).
- AC-2: API `aNameInBracketsOnlyIsEmptyEverywhere` (« (facultatif) », « () », « (T45) » → `required` sur PUT, DELETE et `/foods` ; composition 200, sans aliment, `none`) ; front `prefillText`, `searchText` (emoji jamais coupé, ZWJ compris), spec conteneur « picker with an empty search, nothing sent », repo : rejet AppError sans requête ; e2e : aucun GET `/foods` à l'ouverture de « (facultatif) ».
- AC-3: spec conteneur « written "—", without the asterisk » (zéro connu reste « 0,0 g », pas de note) ; vu à l'écran (recette « mungo » : « dont sucres — »).
- AC-4: API `foodSearchOffersTheDefaultFoodWhenTheWordsFindNothing` (« crème fraîche » → 19410, « Sucre semoule » → 31016, page 1 vide, « sucre » inchangé) ; e2e : recherche « crème fraîche » propose la crème.
- AC-5: API `aCubeOfStockCountsTheDehydratedStock` (1 cube bouillon → 11174, 10 g estimé ; 2 cubes bœuf → 11001, 20 g ; 1 l → 25909 ; sel total 20,4 ; le choix gagne) ; `FoodMatcherTest.aCubeOfStockIsTheDehydratedStock` ; vu à l'écran « 1 cube bouillon — Bouillon de volaille, déshydraté ≈ 10 g ».
- AC-6: spec conteneur « closing a picker while it saves, then opening another » (échec puis succès du premier : le second reste ouvert, sans erreur).
- AC-7: spec conteneur « gr. », « grs », « Grammes » → pas de poids répété, kg → 250 g ; `isGramUnit` ; vu à l'écran « 100 gr. farine » sans poids répété.
- AC-8: diff du contrat (§ Ingredient name key, Food search, Matching, Values), javadoc `IngredientKey`, README ; simulation e2e suivie, e2e nutrition verts.

Voisins (app lancée : API 8320 + `ng serve` 4320, arrêtés par PID ensuite ; base `backend/data` supprimée) : écran nutrition ouvert, bascule portion/recette, sélecteur ouvert/fermé, recherche — e2e existants verts avant → après.
Probe UI (360, 390, 1280 ; pas d'échelle d'espacement dans le projet) : recettes normales 0 High, 0 Medium ; sélecteur « (facultatif) » 0 High, 0 Medium ; nom le plus long (120 caractères, mots sans espace de 99/113 lettres) 2 à 4 Medium `squeezed-text` sur le titre de recette, la ligne d'ingrédient et le titre du panneau — gardés : un mot ininterrompu de 100 lettres doit se couper, éléments non touchés par cette tâche. 0 erreur de page partout ; la recherche pré-remplie de 99 lettres + emoji répond (plus d'attente sans fin).

### Mend
Agent frais lancé pour la reprise (l'auteur n'est plus là) : lus code-fix-round.md, code.md, task.md, notes.md, review.md, docs/api-nutrition.md, packs java et angular (architecture, coding-standard).

**Plan (mend).** N1 `NameWords.withoutNotes` coupe une parenthèse aux virgules (pas entre deux chiffres) et n'ôte que les parties note ; N2 champ `known` dans `Amount` (back, DTO, modèle, simulation e2e), `isUnknown` lit `known` ; N3 `hasSearchWord` dans les règles, la façade n'envoie pas une recherche sans mot ; N4 le conteneur tient « qui enregistre » par session de sélecteur et met les envois en file ; N5 `InputText.isText` ; N6 403 dans le contrat ; N7 `NutritionFiles.Shared` (lecture unique) ; N8 vitest qui lit `units.csv`.

**Code handoff (mend).**
- N1 fixed — une partie est une note seulement si elle **commence** par un mot de `note-words.csv` ou **est** une quantité + unité (« 200 g », « 50g », « 1,5 l », « 1 c. à soupe ») ; les autres parties restent : « sucre (glace, pour décorer) » → `sucre glace` ; « farine (T45 de préférence) », « chocolat (noir pour pâtisserie) », « beurre (50 g ramolli) » restent des variantes entières. Contrat § Ingredient name key, javadoc d'`IngredientKey` et de `NameWords`, en-tête de `note-words.csv`, README des données, `keyOf` de la simulation e2e alignés.
- N2 fixed — `Amount.known` (false quand aucun aliment compté n'a de valeur pour ce nutriment, y compris sans aucun ingrédient compté ; `complete` inchangé). L'écran écrit « — » sur `known: false`, plus sur `value === 0` : un 0 connu reste « 0,0 g », avec « * » s'il est incomplet. § Values réécrit (la ligne fausse retirée).
- N3 fixed — `hasSearchWord` (lettre ou chiffre hors parenthèses, la règle de l'API) : la façade n'envoie pas « (T45) », « - », « () », « 🍓 » ; état `idle` → le sélecteur affiche « Tapez le nom d'un aliment. », pas d'erreur. `prefillText` s'appuie dessus.
- N4 fixed (« ça marche ») — `saving` du sélecteur = la session qui a envoyé (`savingFor === pickerSession`) : le second sélecteur n'affiche pas « Enregistrement… » du premier ; un choix fait dedans attend la fin du premier (file `queue`), puis part ; la façade continue d'en prendre un à la fois. decided for you: le choix du second sélecteur est envoyé après le premier plutôt que refusé avec un message (undo : remettre le retour anticipé de `send` et un message).
- N5 fixed — copie `NutritionValidator.isText` supprimée, les quatre appels passent par `InputText.isText` (prend la règle U+001C–U+001F de l'autre mend sans rien de plus).
- N6 fixed — POST composition, PUT et DELETE choices listent 403 `forbidden_origin`, avec un paragraphe « Origin of a write » qui renvoie à `api-recipes.md`.
- N7 fixed — `NutritionFiles` lit `units.csv` et `note-words.csv` une fois par exécution dans `Shared` ; le composant (`units()`) et la clé statique (`sharedUnits()`, `noteWords()`) partagent les mêmes listes ; `NameWords` ne lit plus de fichier (`readUnits`/`readNoteWords` supprimés). Test : `units()` du composant est la même liste que `sharedUnits()`.
- N8 fixed — vitest `the gram units are exactly the exact 1 g lines of units.csv` : lit `backend/src/main/resources/nutrition/units.csv` et vérifie, ligne par ligne, `isGramUnit(unit) === (grams 1 et exact)` (épingle `GRAM_UNITS` et `unitWords`).
- `composition.repository.ts` pas touché (helper de l'autre mend).

exposes (changement) : `Amount.known` (contrat HTTP, modèle front `Amount`) ; front `hasSearchWord` ; back `NutritionFiles.sharedUnits()`, `NutritionFiles.noteWords()` remplacent `readUnits()`, `readNoteWords()` ; `NutritionValidator.isText` retiré.

**Self-check (mend).**
- `mvn -f backend/pom.xml verify` → BUILD SUCCESS, 356 tests, 0 échec.
- `npm --prefix frontend test` → 34 fichiers, 366 tests verts ; `npm run lint` → « All files pass linting » ; `npm run build` → bundle généré ; `node tools/areas-check.mjs` → OK.
- e2e nutrition (`playwright.local.config.ts` sur 4320, supprimé ensuite ; serveur arrêté par Playwright) → 8/8 verts, dont le nouveau « a note in a bracket leaves its variant; a recipe with nothing counted shows « — » ».
- Tests vus rouges sur l'ancien code : conteneur N4 (« Saving… » du premier, choix jeté), test « ignores presses while saving » réécrit, façade N3 (recherche « (T45) » envoyée).
- N1 : `IngredientKeyTest.onlyThePartsOfABracketThatAreNotesAreLeftOut` (+ les anciens cas toujours verts) ; e2e : choix sur « sel (fin, pour la pâte) » stocké sous `sel fin`.
- N2 : API `linesNotCounted` (`known: false`), `aValueIsKnownWhenACountedFoodHasIt` (sel : 0 kcal connu), `aMissingValueMakesTheNutrientIncomplete` (mungo seul : sucres inconnus ; mungo + sucre : connus, incomplets) ; specs conteneur « a rounded 0 beside a known food is "0,0 g *" » et « no counted ingredient: every value is "—" » ; e2e recette sans ingrédient compté → « — ».
- N3 : spec façade (aucun appel pour « (T45) », « - », « () », « 🍓 »…), spec `hasSearchWord`, e2e : « (T45) » tapé → indice « Tapez le nom d'un aliment. », aucun GET `/foods`, pas d'erreur.
- N4 : spec conteneur « a pick in a second picker while the first one saves » (pas de « Enregistrement… » hérité ; le choix part après le premier, le panneau se ferme ensuite).
- N7 : `NutritionFilesTest.theUnitsAreReadOnce`. N8 : vitest ci-dessus.
- Probe UI non relancé : seuls changent le texte d'une valeur (« — » déjà mesuré) et l'état du statut d'enregistrement ; e2e de mise en page (320/390/1280) verts.

# Registre du code — nutrition (maevidoo-forge)

> Ce que `/forge-code-sweep` a trouvé **dans la zone nutrition**, et ce qu'il en est advenu. Une tâche qui travaille ici lit ce fichier et aucun autre. Mode d'emploi : voir l'en-tête de `docs/code-ledger/recipes.md`.

## Important

### C-5 · Moyenne — Un choix d'aliment pour « farine (T110) » s'applique à toutes les farines de toutes les recettes
- kind: proposal · size: M
- where: `backend/src/main/java/app/maevidoo/nutrition/business/IngredientKey.java:24-26` vs `FoodMatcher.java:127-147`; `NutritionService.java:60-71`
- check: composition `farine (T45)`, `farine (T110)`, `farine` → 9440/9436/9436 ; `PUT /api/nutrition/choices {"ingredient":"farine (T110)","foodCode":"9410"}` → les trois à 9410
- status: fixed 2d41ea1 (nutrition/T03) — la clé garde les mots entre parenthèses, sans repli ni migration
- first seen: 2026-12-04 · last seen: 2026-12-04

## Réserve — nettoyée par les tâches qui passent ici

### C-30 · Moyenne — Une recette acceptée par l'API recettes peut faire échouer la composition pour toujours (400)
- kind: defect · size: S
- where: `backend/src/main/java/app/maevidoo/nutrition/business/NutritionValidator.java:167-169, 178-179` (`isText` refuse les caractères de contrôle) vs `recipes/business/RecipeValidator.java:134-158` (ne les refuse pas); `IngredientLimitsTest` ne compare que 7 constantes
- check: créer une recette avec l'ingrédient `"sel\u0007"` → 201 ; `GET` de sa composition → 400, « Réessayer » n'aide jamais
- status: backlog — corriger des deux côtés (recettes refuse aussi), ou une règle commune
- first seen: 2026-12-04

### C-31 · Basse — La recherche pré-remplie du sélecteur peut être refusée par l'API : erreur sans fin, ou attente infinie
- kind: defect · size: S
- where: `nutrition/state/composition/model/composition.validators.ts:42` (`slice(0,100)` coupe un emoji); `facade.impl` `search` (`:66-67`, pas de `catch`); `NutritionValidator.java:80-83` (`(facultatif)` → `required`)
- check: ingrédient `(facultatif)` → ouvrir le sélecteur ; nom de 99 caractères + emoji → attente sans fin
- status: backlog — depuis nutrition/T03, « (facultatif) » a une clé de choix (PUT 200) mais `/foods` répond toujours `required` : la moitié « choix » du constat n'est plus vraie
- first seen: 2026-12-04

### C-32 · Basse — Fermer un sélecteur pendant un enregistrement puis en ouvrir un autre : l'ancien enregistrement agit sur le nouveau
- kind: defect · size: S
- where: `frontend/src/app/nutrition/composition/nutrition-container.ts:206-213`; `food-picker.ts:30,160`
- check: lire `send` : seul `pickedIndex() === null` est testé après l'attente
- status: backlog — les données enregistrées restent justes, seul l'affichage du second sélecteur est faux
- first seen: 2026-12-04

### C-33 · Basse — L'écran a sa propre liste des unités « grammes », différente de `units.csv`
- kind: defect · size: S
- where: `nutrition-view.ts:26,38` (`GRAM_UNITS`) vs `backend/src/main/resources/nutrition/units.csv`
- check: ingrédient `100 gr.` → poids affiché deux fois
- status: backlog
- first seen: 2026-12-04

### C-34 · Basse — Surface inutilisée, et « le dernier enregistrement a échoué » tenu à deux endroits
- kind: debt · size: S
- where: `clearChoice` (store/facade/mock seulement); `WeightEstimator.java:48` (`estimate` à 3 arguments, utilisé par son test seulement); `statusChoice` + `failed` local (`nutrition-container.ts:62,207`)
- check: `grep -rn "clearChoice" frontend/src --include=*.ts | grep -v spec`
- status: backlog
- first seen: 2026-12-04

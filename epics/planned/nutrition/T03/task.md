# Task: Un choix d'aliment par variante : « farine (T45) » et « farine (T110) » ne partagent plus leur choix

## Meta
- status: in_progress
- type: feature
- ceremony: governed
- ceremony_reason: auto — change le contrat HTTP public (docs/api-nutrition.md § Ingredient name key) et le sens des clés déjà enregistrées
- ceremony_override: none
- depends_on: []
- areas: [nutrition]
- product_class: standard
- orient: done
- brief_source: [epics/sweeps/code-2026-12-04.md]

## Goal
C-5 du rapport `epics/sweeps/code-2026-12-04.md` : « Un choix d'aliment pour « farine (T110) » s'applique à toutes les farines de toutes les recettes ». Pablo (2026-12-06) : « C-5: je veux séparer les variantes ».

## Boundary / non-goals
- Le rapprochement automatique (`FoodMatcher`) ne change pas.
- Pas d'écran nouveau ; les textes ne changent pas.
- Les pluriels, accents et articles restent confondus (« Farines (T45) » = « farine (t45) »).

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Un choix fait pour « farine (T110) » s'applique à « farine (T110) », « Farines (t110) », « la farine (T110) » dans toutes les recettes, et **pas** à « farine (T45) » ni à « farine ». | test d'API : `PUT /api/nutrition/choices` puis composition des trois noms |
| AC-2 | Un choix fait pour « farine » s'applique à « farine », « Farines », « de la farine », et pas à « farine (T45) ». | test d'API |
| AC-3 | Sans choix, chaque nom garde le rapprochement automatique d'aujourd'hui (« farine (T45) » → 9440). | test existant de `FoodMatcher` / composition vert |
| AC-4 | La clé garde ses règles actuelles (nettoyage, pliage `TextFold`, articles en tête retirés, pluriel `s`/`x`), avec en plus les mots entre parenthèses ; clé vide → `required`, plus de 240 caractères → `too_long`. | tests de `IngredientKey` |
| AC-5 | Le contrat `docs/api-nutrition.md` § Ingredient name key dit la nouvelle règle ; la simulation e2e (`frontend/e2e/nutrition/api-simulated.ts`) suit la même règle, et les e2e nutrition passent. | diff + `npm --prefix frontend run e2e -- e2e/nutrition` |
| AC-6 | Les choix déjà enregistrés restent lisibles : une clé ancienne (sans parenthèses) vaut désormais pour le nom sans parenthèses (« farine »), sans erreur au démarrage ni migration destructive. | test sur une base contenant une clé ancienne |

## Shared shapes
- 

## Touches
- 

## For the owner
- Un choix fait avant ce changement pour « farine (T110) » était enregistré sous « farine » : il s'appliquera désormais à « farine » seule. Pablo a confirmé que la base ne contient que des données de départ (C-6), donc rien n'est réécrit.

## Load
- `epics/sweeps/code-2026-12-04.md` § C-5 — la demande et la façon de vérifier
- `docs/api-nutrition.md` § Ingredient name key, § Food search — le contrat à modifier
- `docs/code-ledger/nutrition.md` — registre de la zone (C-5 accepté ; réserve à nettoyer en passant)
- `forge/packs/java/rules/architecture.md`, `forge/packs/java/rules/coding-standard.md` — code Java
- `node forge/packs/core/tools/backlog.mjs show nutrition/T01` — la décision « clé sans parenthèses » qu'on remplace
- left out: packs Angular (seul `e2e/nutrition/api-simulated.ts` change côté front)

## Reuse / prior art
- Already exists?: yes — `NameWords.ofIngredient(name, keepBrackets)` existe déjà
- Candidate paths: `backend/src/main/java/app/maevidoo/nutrition/business/IngredientKey.java:22-24`, `NameWords.java:37-53`, `NutritionService.java:60-71`, `NutritionValidator.java`, `frontend/e2e/nutrition/api-simulated.ts:131-144`

## Visual (UI only)
- visual_fidelity: none

## DoD
- [ ] All AC ids above have evidence
- [ ] Contrat mis à jour
- [ ] Registre : C-5 marqué fixed à la clôture

## Gate
- [x] Human approved plan (Go) — gate: Go — carte du 2026-12-06 (option « Go », sans repli)

## Notes
- means: clé = `NameWords.key(NameWords.ofIngredient(clean(name), true))` — because la fonction existe déjà et c'est la règle que le rapprocheur suit en premier.
- assumption: pas de repli sur la clé sans parenthèses (sinon un choix pour « farine » reprendrait « farine (T45) », le contraire de ce que Pablo demande) ; undo : ajouter le repli dans `NutritionService`.
- assumption: pas de migration de données (C-6 : base de départ seulement).

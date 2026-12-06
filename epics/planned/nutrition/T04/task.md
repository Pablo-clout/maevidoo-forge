# Task: Corriger les bugs de la zone nutrition

## Meta
- status: in_progress
- type: bug
- ceremony: governed
- ceremony_reason: auto — change le contrat HTTP (règle de la clé de choix, ordre de la recherche) et les valeurs calculées
- ceremony_override: none
- depends_on: []
- areas: [nutrition]
- product_class: standard
- orient: done
- brief_source: [docs/code-ledger/nutrition.md]

## Goal
Pablo (2026-12-06) : « concentre toi sur la correction des bugs … travail de manière automatique », puis « ok » aux recommandations 2 à 6 du fil. Idées `decide-les-notes-entre-parentheses-beurre-pour-le-moule-sel`, `decide-un-nom-qui-n-est-qu-une-parenthese-facultatif-a-une-c`, `decider-une-valeur-incomplete-sans-aucune-donnee-s-affiche-0`, `decider-creme-fraiche-sucre-semoule-ne-trouvent-aucun-alimen`, `decider-1-cube-de-bouillon-compte-10-g-de-bouillon-pret-a-bo`, `contrat-nutrition-et-javadoc-d-ingredientkey-la-premiere-cle` ; registre `docs/code-ledger/nutrition.md` C-31, C-32, C-33.

## Boundary / non-goals
- Les variantes entre parenthèses (T45, T110) restent séparées (nutrition/T03).
- C-30 (caractère de contrôle) est corrigé côté recettes par recipes/T05.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Les mots de note entre parenthèses ne comptent pas dans la clé de choix : « beurre (pour le moule) », « sel (facultatif) », « farine (environ 200 g) » prennent le choix de « beurre », « sel », « farine ». La liste des mots de note est un fichier de données de la zone (au moins : facultatif, optionnel, environ, pour, selon, au goût, quantités et unités) ; une parenthèse sans mot de note reste une variante (« farine (T45) »). | tests de `IngredientKey` + test d'API |
| AC-2 | Un nom qui n'est qu'une parenthèse (« (facultatif) », « () ») est un nom vide partout : `required` pour `/choices` comme pour `/foods`, et la composition le traite sans aliment. Le sélecteur ne pré-remplit jamais une recherche que l'API refuse (C-31) et ne coupe pas un emoji. | tests d'API + spec front |
| AC-3 | Une valeur nutritionnelle sans aucune donnée s'affiche « — » (inconnu), jamais « 0 g * ». | spec vue |
| AC-4 | Quand la recherche par mots ne trouve rien mais qu'un aliment par défaut existe pour ce nom (ex. « crème fraîche », « sucre semoule »), cet aliment est proposé en tête. | test d'API `/foods` |
| AC-5 | « 1 cube » de bouillon compte comme un cube de bouillon déshydraté (poids d'un cube, aliment Ciqual du bouillon déshydraté), pas 10 g de bouillon prêt à boire. | test de composition |
| AC-6 | Fermer un sélecteur pendant un enregistrement puis en ouvrir un autre : le premier enregistrement n'agit plus sur le second (C-32). | spec conteneur |
| AC-7 | L'écran reconnaît les grammes comme `units.csv` (« gr. », « grs ») : pas de poids affiché deux fois (C-33). | spec vue |
| AC-8 | Le contrat `docs/api-nutrition.md` et la javadoc d'`IngredientKey` disent la règle exacte (mots de note, nom vide, ordre de recherche) ; la simulation e2e suit. | diff + e2e nutrition verts |

## Shared shapes
- 

## Touches
- alone: l'écran Valeurs nutritionnelles et l'API nutrition corrigés ; aucune autre tâche n'en dépend.

## For the owner
- 

## Load
- `docs/code-ledger/nutrition.md` — C-30 à C-34
- `docs/api-nutrition.md` — contrat à modifier
- `backend/src/main/resources/nutrition/README.md` — fichiers de données de la zone
- `forge/packs/java/rules/coding-standard.md`, `forge/packs/angular/rules/coding-standard.md`
- `node forge/packs/core/tools/backlog.mjs show nutrition/T03` — la clé avec parenthèses
- left out: architecture packs (pas de nouveau module)

## Visual (UI only)
- visual_fidelity: none
- viewports: [360, 390, 1280]

## DoD
- [ ] All AC ids above have evidence
- [ ] Registre : C-31, C-32, C-33 marqués à la clôture

## Gate
- [x] Human approved plan (Go) — gate: Go — Pablo : « ok » aux recommandations et « travaille de manière automatique » (2026-12-06 20:05–20:08 Paris)

## Notes
- assumption: pas de migration ; les choix déjà enregistrés sous une clé qui contenait un mot de note ne sont plus atteints (base de départ seulement, C-6).

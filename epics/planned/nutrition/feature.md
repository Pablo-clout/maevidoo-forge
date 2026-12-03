# Feature: Composition nutritionnelle d'un plat

## Meta
- code_root: .
- brief_source: []
- epic: photo des ingrédients et composition du plat (`docs/vision.md` § 3)

## Goal
- Vision (§ 2, § 3) : « connaître la composition nutritionnelle d'un plat en photographiant ses ingrédients » — « calculer la composition nutritionnelle du plat (glucides, protéines, sucres, lipides, etc.) ». Demandé par Pablo le 2026-11-27.
- Cette première étape, choisie par Pablo (carte du 2026-12-03) : **le calcul depuis les ingrédients déjà saisis** de la recette. La photo et la reconnaissance viennent ensuite.

## Scope (detailed)
- Table d'aliments **Ciqual 2025 (Anses, Etalab 2.0)**, copiée dans l'API — choix de Pablo (carte du 2026-12-03). Fichier source : `tools/data/ciqual-2025.xlsx` (MD5 `0d9758ce23f3f13dd63a005bc1bb4f2c`, identique à la publication `doi:10.57745/RDMHWY`).
- Rapprochement ingrédient → aliment **automatique et corrigeable**, la correction retenue pour toutes les recettes — choix de Pablo (carte du 2026-12-03).
- Ingrédients sans poids (« 2 œufs », « 1 c. à soupe ») : **poids estimé**, marqué « estimé » ; ce qui ne peut pas l'être est listé comme non compté — recommandation en attente de la réponse de Pablo (carte du 2026-12-03) : `assumption`, voir § Decisions.
- Un écran « Valeurs nutritionnelles » d'une recette, ouvert depuis sa fiche : par portion (et pour la recette entière), énergie, glucides dont sucres, protéines, lipides dont saturés, fibres, sel ; la liste des ingrédients avec l'aliment retenu et le poids compté ; changer l'aliment d'un ingrédient.

## Out of scope
- La photo des ingrédients et leur reconnaissance (idée notée, feature nutrition).
- Les vitamines et minéraux (la table les a ; l'écran se limite aux valeurs d'une étiquette nutritionnelle).
- Stocker la composition avec la recette : elle est recalculée à chaque ouverture.

## SSOT & refs
- Contrat HTTP : [docs/api-nutrition.md](../../../docs/api-nutrition.md)
- Vision : [docs/vision.md](../../../docs/vision.md)
- Tâches : [T01 — API](T01/task.md) · [T02 — écran](T02/task.md)

## Decisions & risks
- **L'API nutrition ne lit jamais les recettes** (le back de la zone) : le front envoie la liste d'ingrédients qu'il affiche (`POST /api/nutrition/composition`). — applies to: T01. Why: règle des zones (`areas.md` § 1) ; le mode cuisine a fait pareil côté front.
- **Le front de la zone nutrition lit `GET /api/recipes/{id}` lui-même** (comme kitchen), avec sa propre simulation d'API e2e. — applies to: T02.
- **La carte des zones** : `areas.json` active `nutrition` (front, e2e, back main/test), écrit au plan ; **aucune tâche n'édite `areas.json`**, un manque remonte au plan. — applies to: T01, T02.
- **Le contrat `docs/api-nutrition.md` est figé pendant la construction** : aucun auteur ne l'édite ; un changement remonte au plan et les deux tâches sont prévenues. — applies to: T01, T02.
- **Une seule personne** (pas encore de comptes, API sur la machine seulement) : un choix d'aliment est global. — applies to: T01, T02.
- **T01 et T02 sortent ensemble** (même branche, même PR). — applies to: T01, T02.
- **Ingrédients sans poids : estimés** (recommandé, en attente de Pablo). Undo : les poids `estimated` deviennent `unknown` (une ligne dans le calcul du poids de T01), l'écran n'a rien à changer. — applies to: T01 (calcul), T02 (mention « estimé »).
- **`TextFold` passe dans `common`** (`app.maevidoo.common.business.TextFold`) : la clé d'un nom d'ingrédient se plie comme la recherche des recettes ; dupliquer la règle serait de la logique en double. — applies to: T01.
- Risque : le rapprochement par le nom se trompe ; d'où une liste d'aliments par défaut pour les ingrédients courants et le choix de l'aliment sur l'écran.

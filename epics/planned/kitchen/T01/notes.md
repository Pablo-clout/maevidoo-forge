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

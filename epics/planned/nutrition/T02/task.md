# Task: Écran « Valeurs nutritionnelles » d'une recette

## Meta
- status: in_progress
- type: feature
- ceremony: governed
- ceremony_reason: auto — nouvel écran sur un contrat d'API public nouveau ; worker_tier fast ; même niveau que T01, revue commune
- ceremony_override: none
- depends_on: []
- areas: [nutrition, recipes, shared:frontend]
- product_class: standard
- orient: done
- brief_source: []

## Goal
- Pablo : « connaître la composition nutritionnelle d'un plat » (vision § 2), « glucides, protéines, sucres, lipides, etc. » (§ 3), calculée « depuis les ingrédients déjà saisis », rapprochement « automatique, corrigeable », « ton choix est retenu pour toutes tes recettes » (cartes du 2026-12-03).
- Cette tâche : l'écran, ouvert depuis la fiche d'une recette, sur le contrat [docs/api-nutrition.md](../../../../docs/api-nutrition.md).

## Boundary / non-goals
- Pas de photo. Pas de modification de la recette depuis cet écran. Pas de vitamines.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | La fiche d'une recette offre un lien « Valeurs nutritionnelles » (secondaire, dans le contenu, après les étapes, avant « Supprimer ») vers `/nutrition/:id` ; « Cuisiner » reste l'action principale. | test de la fiche |
| AC-2 | `/nutrition/:id` lit la recette (`GET /api/recipes/{id}`) puis sa composition (`POST /api/nutrition/composition` avec ses portions et ingrédients) et affiche, pour une portion : énergie (kcal), glucides dont sucres, protéines, lipides dont acides gras saturés, fibres, sel — en grand, lisible à bout de bras ; une bascule « Par portion » / « Recette entière ». | test du conteneur + e2e |
| AC-3 | Sous les valeurs : chaque ingrédient tel qu'écrit dans la recette, l'aliment retenu et le poids compté (« 250 g », « ≈ 100 g » quand estimé) ; « non compté » quand `weight: unknown` ou `food: null` ; une phrase quand des valeurs sont estimées (`estimated`) ou des ingrédients non comptés (`uncounted > 0`) ; une valeur `complete: false` porte un astérisque renvoyant à « valeur incomplète : la table n'a pas cette donnée pour tous les aliments ». | test de la vue |
| AC-4 | Toucher un ingrédient ouvre un choix d'aliment : un champ de recherche (`GET /api/nutrition/foods?q=`), la liste des résultats, « Revenir au choix automatique » quand `matchedBy: chosen`. Choisir enregistre (`PUT /choices`), ferme, et recalcule ; l'ingrédient affiche l'aliment choisi. Utilisable au doigt et au clavier, focus rendu à l'ingrédient. | test + e2e |
| AC-5 | États : chargement ; recette sans ingrédient (n'arrive pas : une recette en a au moins un) → message, pas d'appel ; recette introuvable (404) → message et retour à la liste ; échec du calcul ou de l'enregistrement → message et « Réessayer », rien de perdu. | tests |
| AC-6 | La source « Anses. 2025. Table de composition nutritionnelle des aliments Ciqual » est affichée sous les valeurs. | test de la vue |
| AC-7 | Aucun texte en dur : tout dans `public/i18n/fr.json` (clés `nutrition.*`, `detail.nutrition`) ; zone `frontend/src/app/nutrition/` montée par `app.routes.ts` (`/nutrition`), sans import d'une autre zone ; mobile d'abord (320 px sans défilement horizontal), sonde UI passée à 320, 390 et 1280. | `npm --prefix frontend test`, `npm --prefix frontend run lint`, `node tools/areas-check.mjs`, sonde UI |
| AC-8 | Parcours e2e : fiche → valeurs → changer l'aliment d'un ingrédient → valeurs recalculées, avec une simulation d'API propre à la zone (`frontend/e2e/nutrition/`). | `npm --prefix frontend run e2e` |

## Shared shapes
- Le contrat HTTP : [docs/api-nutrition.md](../../../../docs/api-nutrition.md) — écrit au plan, **figé pendant la construction** (ne pas l'éditer) ; T01 le sert. Les tests et l'e2e de T02 le simulent, ils n'attendent pas T01.
- Route : `/nutrition/:id` (le texte de l'adresse dans la fiche, comme `/cook/:id` — aucun import entre zones).

## Touches
- T01 sert l'API ; T02 n'édite rien de `backend/` ni `areas.json`.
- alone: un lien « Valeurs nutritionnelles » qui mène à un écran en erreur tant que T01 n'est pas livré — les deux sortent dans la même branche et la même PR (feature.md § Decisions).

## For the owner
- Ingrédients sans poids : carte en attente ; l'écran affiche « ≈ » et la phrase « valeurs estimées » (recommandé).

## Load
- forge/packs/angular/rules/architecture.md — nouvelle zone, domaine state/facade/repository
- forge/packs/angular/rules/coding-standard.md — code Angular
- docs/api-nutrition.md — le contrat
- frontend/src/app/kitchen/ (routes, cook-container/view, state/cooking, screens.testing.ts) — le modèle d'une zone qui lit une recette
- frontend/src/app/recipes/detail/detail-view.ts et detail-container.spec.ts — le lien à ajouter
- frontend/e2e/kitchen/ — simulation d'API et parcours
- forge/packs/visual-qa/rules/visual-qa.md § probe — la sonde UI
- left out: forge/packs/angular/rules/pwa.md (hors sujet), library-first.md (les wrappers `@app/ui-wrapper` suffisent : dialog, text-field, button, link, message, loading)

## Reuse / prior art
- Already exists?: no
- Candidate paths: `libs/ui-wrapper` (UiDialog, UiTextField, UiButton, UiLink, UiMessage, UiLoading), `core/format/ingredient.ts` (formatIngredient), `core/navigation`, `libs/shared-state`.

## Visual (UI only)
- visual_fidelity: interpretive (pas de maquette ; direction de `docs/vision.md` § 5 : sobre, aéré, lisible à bout de bras)
- visual_refs: []
- viewports: [320, 390, 1280]
- interaction_states: [loading, loaded, per-serving, whole-recipe, estimated, uncounted, picker-open, picker-empty, saving, error]

## DoD
- [ ] All AC ids above have evidence
- [ ] Probe gate run at each viewport
- [ ] Tests / lint / e2e evidenced

## Gate
- [x] Human approved plan (Go) — gate: Go — carte de Pablo, 2026-12-03

## Notes
- assumption: la bascule par portion / recette entière ne change pas l'adresse (pas utile au rechargement).

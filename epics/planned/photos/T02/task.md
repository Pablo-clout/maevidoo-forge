# Task: Photos sur la fiche et dans la liste

## Meta
- status: in_progress
- type: feature
- ceremony: governed
- ceremony_reason: auto — écran changé sur un contrat d'API nouveau ; même niveau que T01, revue commune ; worker_tier fast
- ceremony_override: none
- depends_on: []
- areas: [recipes, shared:frontend-i18n]
- product_class: standard
- orient: done
- brief_source: []

## Goal
- Pablo (carte du 2026-12-04) : « Ajouter une ou plusieurs photos à une recette, visibles sur la fiche et dans la liste. Aucun service externe. »
- Cette tâche : les écrans, sur le contrat [docs/api-recipes.md § Photos of a recipe](../../../../docs/api-recipes.md).

## Boundary / non-goals
- Rien dans `backend/`. Le formulaire de recette ne change pas. Pas de photo en mode cuisine ni sur l'écran nutrition.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | La fiche montre la couverture en grand sous l'en-tête (proportions gardées, pas déformée), avec un texte alternatif ; sans photo, rien ne la remplace. | test de la vue |
| AC-2 | Une section « Photos » de la fiche (après les étapes, avant « Valeurs nutritionnelles ») montre les vignettes dans l'ordre et un bouton « Ajouter une photo » qui ouvre le choix du téléphone (appareil photo ou galerie, `accept="image/*"`). L'image est redessinée en JPEG ≤ 1600 px (qualité 0,85, orientation appliquée) puis envoyée ; pendant l'envoi le bouton est occupé et un message l'annonce ; à la fin la vignette apparaît et c'est annoncé. À 10 photos le bouton laisse place à une phrase. | test du conteneur + e2e |
| AC-3 | Toucher une vignette ouvre la photo en grand (dialogue) avec « Mettre en couverture » (absent pour la couverture) et « Supprimer la photo » (confirmation) ; chaque action met à jour la fiche avec la `PhotoList` reçue et rend le focus à un endroit sensé. Utilisable au doigt et au clavier. | test + e2e |
| AC-4 | Échecs : image illisible, format refusé, trop lourde, 10 photos, réseau ou serveur → un message propre à chaque cas (selon `code`), rien d'autre n'est perdu, on peut réessayer. Double appui ou double choix pendant un envoi : un seul envoi. | tests |
| AC-5 | La liste montre la vignette de couverture (`size=thumbnail`) de chaque recette qui en a une ; les titres restent alignés avec ou sans photo ; images chargées paresseusement. | test de la vue + e2e |
| AC-6 | Aucun texte en dur (clés dans `public/i18n/fr.json`, en français) ; zone `recipes` sans import d'une autre zone ; mobile d'abord (320 px sans défilement horizontal) ; sonde UI passée à 320, 390 et 1280. | `npm --prefix frontend test`, `npm --prefix frontend run lint`, `node tools/areas-check.mjs`, sonde UI |
| AC-7 | Parcours e2e (`frontend/e2e/recipes/`, API simulée) : fiche → ajouter une photo → elle devient la couverture → en ajouter une 2e, la mettre en couverture → en supprimer une → la liste montre la vignette. | `npm --prefix frontend run e2e` |

## Shared shapes
- Le contrat HTTP : [docs/api-recipes.md § Photos of a recipe](../../../../docs/api-recipes.md) — **figé pendant la construction**. T02 le simule (tests, e2e) et n'attend pas T01.
- Adresse d'une image : `/api/recipes/{id}/photos/{photoId}?size=full|thumbnail`, utilisée directement en `src` d'image.

## Touches
- T01 sert l'API ; T02 n'édite rien de `backend/`.
- alone: la fiche affiche une section « Photos » dont l'ajout échoue (message d'erreur) tant que T01 n'est pas livré — les deux sortent dans la même PR.

## For the owner
-

## Load
- forge/packs/angular/rules/architecture.md — state/facade/repository de la zone recipes
- forge/packs/angular/rules/coding-standard.md — code Angular
- docs/api-recipes.md § Photos of a recipe — le contrat
- frontend/src/app/recipes/detail/ (detail-view.ts, detail-container.ts, spec) et list/ (list-view.ts) — les écrans touchés
- frontend/src/app/recipes/state/recipes/ (model, dto, mapper, repository, facade, store) — où passent les données
- frontend/libs/ui-wrapper/ (dialog, confirm-dialog, button, message, loading) — les composants à réutiliser
- frontend/e2e/recipes/ (api-simulated.ts, journey.spec.ts) — simulation et parcours
- forge/packs/visual-qa/rules/visual-qa.md § probe — la sonde UI
- left out: forge/packs/angular/rules/pwa.md, library-first.md (canvas et createImageBitmap du navigateur suffisent)

## Reuse / prior art
- Already exists?: no
- Candidate paths: `@app/ui-wrapper` (UiDialog, UiDialogConfirmation, UiButton, UiMessage), `core/announcements/announcer.ts`, `recipes/state/recipes`.

## Visual (UI only)
- visual_fidelity: interpretive (pas de maquette ; `docs/vision.md` § 5 : sobre, aéré, mobile d'abord, gros boutons)
- visual_refs: []
- viewports: [320, 390, 1280]
- interaction_states: [no-photo, one-photo, several, ten, uploading, upload-error, viewer-open, confirm-delete, list-with-and-without-cover]

## DoD
- [ ] All AC ids above have evidence
- [ ] Probe gate run at each viewport
- [ ] Tests / lint / e2e evidenced

## Gate
- [x] Human approved plan (Go) — gate: Go — carte de Pablo, 2026-12-04

## Notes
- assumption: la couverture est seulement montrée sur la fiche ; les actions passent par la vignette (la couverture est aussi la 1re vignette).
- assumption: le texte alternatif d'une photo est « Photo de <titre> » (pas de légende saisie).

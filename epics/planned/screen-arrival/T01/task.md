# Task: Arrivée sur un écran — garder le focus sur un changement d'adresse sans changer d'écran, et un seul écran « ouverture d'une recette »

## Meta
- status: in_progress
- type: bug
- ceremony: standard
- ceremony_reason: auto — corrige deux écrans en service (liste, mode cuisine, nutrition) et du code partagé ; pas de migration, pas de référence visuelle ; worker_tier fast
- ceremony_override: none
- depends_on: []
- areas: [shared, kitchen, nutrition]   <!-- plus large qu'une zone : la correction met dans `src/app/core/` ce que cuisine et nutrition copient, puis les deux zones l'utilisent -->
- product_class: standard
- orient: done
- brief_source: [epics/sweeps/code-2026-12-04.md]

## Goal
Demande de Pablo : « `/forge fix batch B-1 of epics/sweeps/code-2026-12-04.md` ».
Le lot B-1 du rapport de revue de code du 4 déc. 2026 :
- **C-1 (Haute)** — « La recherche de « Mes recettes » perd les lettres tapées après une pause » : `core/navigation/focus-arrival.ts` met le focus sur le `<h1>` à chaque navigation, même quand seule la partie `?…` de l'adresse change (recherche, filtre par étiquettes, catégorie).
- **C-4 (Moyenne)** — « L'écran « ouverture d'une recette » existe trois fois, et les copies ont divergé » : `kitchen/cook/cook-states.ts` ≈ `nutrition/composition/nutrition-states.ts`, et `idFrom` / `opening` / `arrived` / l'effet de focus copiés dans `cook-container.ts` et `nutrition-container.ts`.

## Boundary / non-goals
- La fiche recette (`recipes/detail/detail-container.ts` + `loading-states.ts`) n'est pas migrée ici : le rapport dit « cuisine et nutrition d'abord, la fiche quand on y repasse ». Elle reste en réserve (idée).
- Pas de changement de textes visibles (mêmes clés Transloco qu'aujourd'hui), pas de changement de mise en page voulu.
- Pas de changement du backend.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Sur « Mes recettes », taper un mot, attendre plus de 300 ms (l'adresse prend `?q=…`), puis continuer à taper : le focus reste dans le champ de recherche et tout ce qui est tapé y est (ex. `creme`, pause 800 ms, ` brulee` → le champ vaut `creme brulee`). | e2e qui tape au clavier (`keyboard.type`, pas `fill()`) avec une pause, ou spec qui démarre `FocusArrival` |
| AC-2 | Ajouter ou retirer une étiquette dans le filtre, ou changer la catégorie, ne déplace pas le focus hors du contrôle utilisé. | spec ou e2e |
| AC-3 | Un vrai changement d'écran (autre chemin, ex. `/recipes` → `/recipes/3`, `/recipes/3` → `/recipes/4`) met toujours le focus sur le `<h1>` du nouvel écran, comme aujourd'hui ; les écrans marqués `FOCUS_BY_SCREEN` gardent leur comportement. | spec de `FocusArrival` (changement de chemin vs changement de requête seule) |
| AC-4 | Cuisine et nutrition utilisent un seul composant partagé pour les états d'ouverture (chargement / introuvable / erreur avec Réessayer et « retour à mes recettes », lien de retour en haut), et une seule fonction pour lire l'id de l'adresse et une seule pour déduire l'état d'ouverture ; les anciennes copies sont supprimées. | `grep` : plus de `cook-states.ts` / `nutrition-states.ts` ni de `idFrom` en double ; specs existantes vertes |
| AC-5 | Ce que voit et entend la personne sur ces états ne change pas : mêmes textes (mêmes clés), même focus sur le titre à l'arrivée et après « Réessayer », même lien de retour en haut sauf sur « introuvable ». | specs existantes de cuisine et nutrition vertes, sans modifier leurs attentes de texte ; e2e cuisine et nutrition verts |
| AC-6 | Quand l'adresse passe d'une recette à une autre sans quitter le mode cuisine (`/cook/7` → `/cook/8`), le panneau des ingrédients est refermé, comme la nutrition referme déjà son sélecteur (écart relevé par la revue). | spec du conteneur cuisine |

## Shared shapes
- Une seule tâche : rien à partager avec une autre tâche de ce plan.

## Touches
- Une seule tâche.

## For the owner
- (rien pour l'instant)

## Load
- `epics/sweeps/code-2026-12-04.md` § C-1 et § C-4 — la demande, avec les lignes et la façon de vérifier
- `docs/code-ledger/shared.md` — registre du code partagé (C-1, C-4, et la réserve que la tâche peut nettoyer en passant)
- `forge/packs/angular/rules/architecture.md` — code Angular, conteneurs/vues, `core/`
- `forge/packs/angular/rules/coding-standard.md` — code Angular
- `forge/packs/core/rules/code-discipline.md` — réutiliser, ne pas dupliquer
- `docs/code-ledger/kitchen.md` et `docs/code-ledger/nutrition.md` — réserve des zones touchées
- left out: `forge/packs/angular/rules/library-first.md` (aucune bibliothèque en jeu), `docs/vision.md` (aucun changement de produit)

## Reuse / prior art
- Already exists?: yes — les deux copies à fusionner
- Candidate paths:
  - `frontend/src/app/core/navigation/focus-arrival.ts`
  - `frontend/src/app/kitchen/cook/cook-states.ts`, `cook-container.ts`, `cook.css`
  - `frontend/src/app/nutrition/composition/nutrition-states.ts`, `nutrition-container.ts`, `nutrition.css`
  - `frontend/src/app/recipes/list/list-container.ts:129-150` (recherche et filtres)

## Visual (UI only)
- visual_fidelity: none
- visual_refs: []
- viewports: [360, 390, 1280]
- interaction_states: [loading, missing, error, success]

## DoD
- [ ] All AC ids above have evidence
- [ ] Reuse decision recorded in `notes.md` (if new helpers)
- [ ] Tests / commands evidenced (`commands.test`, `commands.lint`, `node tools/areas-check.mjs`, `commands.e2e`)
- [ ] Ledger entries C-1 and C-4 marked fixed at close

## Gate
- [x] Human approved plan (Go) — gate: Go — /forge, 2026-12-06

## Notes
- assumption: la fiche recette n'est pas migrée vers le composant partagé dans cette tâche — le rapport la prévoit « quand on y repasse » ; elle part en idée.
- assumption: le composant partagé vit dans `frontend/src/app/core/` (les conteneurs de zone importent déjà `core/navigation`), pas dans `libs/ui-wrapper` (qui ne connaît ni Transloco ni les routes).

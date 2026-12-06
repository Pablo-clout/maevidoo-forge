# Task: Écran « Nouvelle recette » : importer depuis une photo et pré-remplir le formulaire

## Meta
- status: planned
- type: feature
- ceremony: standard
- ceremony_reason: écran existant changé (nouvelle action, attente longue, erreurs) ; pas de donnée nouvelle enregistrée
- ceremony_override: none
- depends_on: []
- areas: [recipes]
- product_class: standard
- orient: done
- brief_source: []

## Goal
Pablo : « faire la photo d'une recette écrite dans un livre ou sur une feuille à la main et l'importer dans l'application, et que le formulaire soit pré-rempli ». Cette tâche : le bouton, la photo, l'attente, le formulaire pré-rempli, les échecs.

## Boundary / non-goals
- Pas de nouvel enregistrement : « Enregistrer » reste le seul moyen de créer la recette, avec les règles d'aujourd'hui.
- La photo lue n'est pas ajoutée aux photos de la recette.
- Pas d'import depuis l'écran de modification d'une recette existante.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | Sur « Nouvelle recette » (`/recipes/new`), une action « Importer depuis une photo » ouvre l'appareil photo du téléphone ou la galerie (`accept="image/*"`, `capture` non forcé) ; la liste « Mes recettes » propose aussi « Importer depuis une photo » à côté de « Nouvelle recette », qui ouvre le même écran et le même choix de photo | test du conteneur + parcours e2e (API simulée) |
| AC-2 | La photo est réduite comme les photos de recette (`RecipeImages.prepare`, JPEG ≤ 1600 px) puis envoyée à `POST /api/recipes/readings` ; pendant la lecture, l'écran dit qu'il lit la recette (message annoncé aux lecteurs d'écran), l'action est désactivée et le formulaire n'est pas modifiable ; « Annuler » arrête l'attente et laisse le formulaire tel quel | tests du conteneur / de la facade |
| AC-3 | Lecture réussie : le formulaire est rempli avec `RecipeReading` (titre, portions — 4 si `null` —, catégorie — « Plat » si `null` —, ingrédients, étapes, étiquettes ; une ligne vide d'ingrédient ou d'étape si la liste est vide) ; un message invite à vérifier la recette lue avant d'enregistrer ; le focus va au titre | test du conteneur ; e2e : photo → formulaire rempli → Enregistrer → fiche créée |
| AC-4 | Un formulaire rempli par une photo compte comme modifié : quitter demande « Quitter sans enregistrer ? » comme une saisie | test |
| AC-5 | Si le formulaire avait déjà une saisie, importer une photo demande d'abord de remplacer la saisie (Remplacer / Garder ma saisie) | test |
| AC-6 | Échecs, chacun avec son texte et le formulaire intact : photo refusée avant l'envoi (pas une image, illisible, trop lourde) ; 503 `reading_unavailable` « L'import par photo n'est pas configuré » ; 422 `no_recipe_found` « Aucune recette lue sur cette photo » ; 400 sur `file` → même texte que la photo refusée avant l'envoi ; 502, réseau ou tout autre statut → « La lecture a échoué, réessayez » | tests de la facade / du conteneur |
| AC-7 | Tous les textes dans `public/i18n/fr.json` (aucun texte en dur) ; bouton ≥ 48 px de haut, lisible à 320 px de large ; lint vert | `npm --prefix frontend run lint`, `npm --prefix frontend test`, capture 390 px et 320 px dans `evidence/` |

## Shared shapes
- exposes (T01, 54ba80a) : `POST /api/recipes/readings` (multipart, part `file`) → 200 `RecipeReading` `{title: string|null; servings: number|null; category: Category|null; ingredients: {quantity|null, unit|null, name}[]; steps: {text}[]; tags: string[]}`, aucun champ absent (`null` ou `[]`). Erreurs (`ErrorBody.code`) : 400 `invalid_input` (sur `file` : `required` | `format` | `too_long`), 422 `no_recipe_found`, 502 `reading_failed`, 503 `reading_unavailable`. Contrat : docs/api-recipes.md § Reading a recipe from a photo, qui finit par « Front end: written by import-photo/T02. » (à remplacer).
- Lit de T01 : `POST /api/recipes/readings` → `RecipeReading` et les codes `invalid_input` (field `file`), `no_recipe_found` (422), `reading_failed` (502), `reading_unavailable` (503) — voir T01 § Shared shapes.
- `FormRecipe` gagne `prefill(draft: DraftRecipe)` : remplit le formulaire sans remettre son point de départ, donc compte comme modifié (AC-4).
- `draftFromReading` : `category` = code du contrat (`main`…) tel quel, `null` → `main` ; `quantity` → texte comme pour l'édition (`toDraft` existant).
- Expose (dans `state/recipes`) : `RecipesRepository.read(photo: Blob): Observable<RecipeReading>` ; facade `readPhoto(file)` et signaux d'état ; `draftFromReading(reading): DraftRecipe` dans le mapper.

## Touches
- T01 : la route et sa réponse.
- alone: sans T01, chaque essai répond 404 → « La lecture a échoué » ; T02 est construit après que T01 a atterri (pilot § A), sur la vraie route.
- docs/api-recipes.md : T01 écrit § Reading a recipe from a photo ; T02 y ajoute le paragraphe « Front end » (réduction, valeurs par défaut, texte par code). fr.json : T02 seul. messages.properties : T01 seul.

## For the owner
- Portions et catégorie non lues : pré-remplies 4 / Plat, comme un formulaire vide. Autre choix possible : laisser les portions vides pour que l'enregistrement les demande.
- L'entrée sur la liste « Mes recettes » (AC-1, deuxième moitié) est un choix de l'auteur du plan : Pablo peut la retirer.

## Load
- docs/api-recipes.md § Photos of a recipe (« Front end ») et la section ajoutée par T01
- frontend/src/app/recipes/new/new-container.ts, form/form-recipe.ts, form/messages.ts — l'écran et le formulaire touchés
- frontend/src/app/recipes/state/recipes/ (data/recipes.image.ts, recipes.repository.ts, recipes.mapper.ts, facade/) — réduction de photo, appels, brouillon
- frontend/src/app/recipes/detail/photos-view.ts — le choix de photo déjà fait sur la fiche (même gestes)
- forge/packs/core/skills/forge-ui-detail/principles.md + anatomy.md cartes button, message
- frontend/e2e/recipes/api-simulated.ts + photos.spec.ts — parcours e2e avec API simulée
- stack (hors budget) : forge/packs/angular/personas + forge/packs/angular/rules/architecture.md, coding-standard.md
- left out: docs/ui-canon.md (n'existe pas)

## Reuse / prior art
- Already exists?: partly
- Candidate paths: `RecipeImages.prepare`, `newDraft`, champ fichier de `photos-view.ts`, `inputGuard`, `Announcer` (core/announcements).

## Visual (UI only)
- visual_fidelity: none
- visual_refs: []
- viewports: [390x844, 320x568]
- interaction_states: [idle, lecture en cours, rempli, chaque échec, confirmation de remplacement]

## DoD
- [ ] All AC ids above have evidence
- [ ] Tests / commands evidenced
- [ ] Captures 390 et 320 dans `evidence/`

## Gate
- [x] Human approved plan (Go) — Pablo, carte « Qui lit la photo » → Claude, 2026-12-06 (valant Go du plan annoncé dans le fil)

## Notes
- decided: « Annuler » abandonne la réponse ; le serveur finit son appel (payé). Pas de délai côté front au-delà de 90 s (60 s serveur + marge). Undo : un délai plus court.
- decided: la question « Remplacer ta saisie ? » (AC-5) vient avant le choix de la photo, pour ne pas payer une lecture jetée. Undo : demander après la lecture.
- decided: « Importer depuis une photo » sur la liste ouvre le sélecteur sur place (un navigateur ne l'ouvre qu'après un geste), puis va à /recipes/new avec le fichier gardé par la facade, et la lecture démarre là. Undo : l'entrée de liste ouvre seulement l'écran.
- decided: le bouton est toujours affiché, même sans clé ; 503 → « pas configuré ». Undo : une route GET de disponibilité qui masque le bouton.
- assumption: une seule photo par import (recette sur deux pages : idée).
- assumption: l'action est secondaire (le formulaire reste l'action principale de l'écran).

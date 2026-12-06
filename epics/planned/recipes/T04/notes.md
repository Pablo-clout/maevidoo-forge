# Task notes: recipes/T04

## Orient
- Request: lot B-2 (C-2, C-3).
- Locations: `recipes.facade.impl.ts:160-210` (savePhoto, reread, unconfirmedAdd), `:101-114` select, `:257-264` reset ; `detail/detail-container.ts:160-175` (addPhoto, lastPicked, retryPhoto) ; `form/form-recipe.ts:172-186` (confirmExit, release) ; `form/form-recipe.html:131` ; `edit/edit-container.ts:118-141` ; `new/new-container.ts:56-75` ; `form/input-guard.ts:13`.
- Spec qui fige le défaut C-2 : `recipes.facade.impl.spec.ts:339-351`.
- Existing flows: fiche (photos : ajouter, réessayer, couverture, supprimer, visionneuse), formulaire (créer, modifier, étiquettes, ingrédients, étapes, garde de sortie, conflit 409).
- Autre fil en cours sur la zone recettes : import d une recette depuis une photo (branche claude/project-thread-ri7yy3), formulaire pré-rempli — risque de conflit sur form-recipe.

## Plan

## Code handoff

## Self-check

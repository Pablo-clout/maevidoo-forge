# Next task prompt

> Le mot laissé à la prochaine session : du contexte seulement, un paragraphe. Ce qui vient ensuite n'est jamais écrit ici : `node forge/packs/core/tools/backlog.mjs next` le dit.

## Context

Last completed: /forge photos/T01–T02 (2026-12-04) — photos des recettes : 0..10 par recette, la première est la couverture (fiche + vignette de liste), gérées sur la fiche une par une, stockées dans la base (`recipe_photo`, migration V5), contrat dans `docs/api-recipes.md` § Photos of a recipe.
What the next session should know that no file says: Pablo a choisi « Photos des recettes » sur la carte du 2026-12-04, devant la photo des ingrédients par IA (elle demandera une clé API Anthropic, pas encore fournie), le brouillon de saisie et les minuteurs. Le bouton partagé `ui-button` a gagné un look `picture`. Les images sont servies `immutable` un an : restaurer une vieille copie de la base pourrait réutiliser des ids de photo (question laissée à Pablo). JDK 25 : voir la mémoire projet.

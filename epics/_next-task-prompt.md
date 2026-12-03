# Next task prompt

> Le mot laissé à la prochaine session : du contexte seulement, un paragraphe. Ce qui vient ensuite n'est jamais écrit ici : `node forge/packs/core/tools/backlog.mjs next` le dit.

## Context

Last completed: /forge kitchen/T01 (2026-12-03) — mode cuisine `/cook/:id?step=&servings=` (zone kitchen activée), écran Ingrédients puis une étape par écran, portions ajustables, écran gardé allumé (Screen Wake Lock).
What the next session should know that no file says: Pablo a choisi « écran d'ingrédients puis étapes » et « portions ajustables, quantités recalculées » (cartes du 2026-12-03). La zone kitchen a sa propre lecture de `GET /api/recipes/{id}` et sa propre simulation d'API e2e (importer celle de `e2e/recipes/` traverserait la frontière). « Supprimer » a quitté la barre de la fiche pour la fin de la fiche ; « Cuisiner » est l'action principale. Le verrou d'écran n'a été vérifié qu'avec une API simulée, jamais sur un vrai téléphone. JDK 25 : voir la mémoire projet. Playwright : Chromium préinstallé.

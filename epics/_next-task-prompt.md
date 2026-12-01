# Next task prompt

> Le mot laissé à la prochaine session : du contexte seulement, un paragraphe. Ce qui vient ensuite n'est jamais écrit ici : `node forge/packs/core/tools/backlog.mjs next` le dit.

## Context

Last completed: /forge recettes/T01 + T02 (2026-12-01) — API Spring (`backend/`) et écrans Angular (`frontend/`) des recettes, carte des zones `areas.json` + `tools/areas-check.mjs`.
What the next session should know that no file says: Contrat HTTP : `docs/api-recettes.md`. Pablo veut **aucun texte en dur** (Transloco `fr.json`, `messages.properties`) et une recette = titre + portions + au moins 1 ingrédient et 1 étape. Trois questions restent ouvertes chez lui (photos, saisie des ingrédients structurée ou libre, connexion) : le code suit les recommandations (pas de photo, quantité/unité/nom, pas de connexion, API sur 127.0.0.1). Pour lancer : `mvn -f backend/pom.xml spring-boot:run` puis `npm --prefix frontend start` (http://localhost:4200). Playwright : utiliser le Chromium préinstallé, ne pas lancer `playwright install`.

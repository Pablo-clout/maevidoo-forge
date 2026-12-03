# Next task prompt

> Le mot laissé à la prochaine session : du contexte seulement, un paragraphe. Ce qui vient ensuite n'est jamais écrit ici : `node forge/packs/core/tools/backlog.mjs next` le dit.

## Context

Last completed: /forge recipes/T03 (2026-12-03) — catégorie fixe obligatoire, étiquettes libres et recherche (API + écrans), migration Flyway 3.
What the next session should know that no file says: Pablo a choisi « catégorie fixe + étiquettes » ; la liste des 7 catégories (Entrée, Plat, Accompagnement, Dessert, Petit-déjeuner, Boisson, Autre) et « Autre » pour les anciennes recettes sont des choix de l'agent qu'il n'a pas encore confirmés. Recherche et étiquettes vivent dans la zone `recipes` ; `catalog` reste planned. Le filtre de la liste est dans l'adresse (`?q=&category=&tag=`, liaison des query params aux inputs du composant). JDK 25 : voir la mémoire projet (download.oracle.com). Playwright : Chromium préinstallé, ne pas lancer `playwright install`.

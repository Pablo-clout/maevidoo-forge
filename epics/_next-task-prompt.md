# Next task prompt

> Le mot laissé à la prochaine session : du contexte seulement, un paragraphe. Ce qui vient ensuite n'est jamais écrit ici : `node forge/packs/core/tools/backlog.mjs next` le dit.

## Context

Last completed: /forge nutrition/T01–T02 (2026-12-03) — composition nutritionnelle d'un plat depuis ses ingrédients : API `/api/nutrition/*` sur la table Ciqual 2025 (CSV généré par `tools/ciqual-import.mjs` depuis `tools/data/ciqual-2025.xlsx`), écran `/nutrition/:id` ouvert depuis la fiche, aliment de chaque ingrédient corrigeable (choix global, clé = mots du rapprocheur).
What the next session should know that no file says: Pablo a choisi « calcul depuis les ingrédients d'abord », « Ciqual », « automatique, corrigeable » (cartes du 2026-12-03) ; la carte « ingrédients sans poids » n'a pas eu de réponse, le poids est estimé (recommandé). Le site de l'ANSES et data.gouv sont bloqués dans le cloud : Pablo a téléchargé le xlsx à la main (entrepot.recherche.data.gouv.fr). Les aliments par défaut et les poids par pièce/unité sont des choix d'auteur, dans `backend/src/main/resources/nutrition/*.csv`. JDK 25 : voir la mémoire projet.

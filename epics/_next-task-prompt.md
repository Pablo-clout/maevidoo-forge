# Next task prompt

> Le mot laissé à la prochaine session : du contexte seulement, un paragraphe. Ce qui vient ensuite n'est jamais écrit ici : `node forge/packs/core/tools/backlog.mjs next` le dit.

## Context

Last completed: /forge import-photo/T01-T03 (2026-12-06) — importer une recette depuis une photo : `POST /api/recipes/readings?reader=ollama|claude` rend un brouillon (rien d'enregistré), lu d'abord par Ollama sur le PC Windows de Pablo (`qwen3-vl:32b`, RTX 4090), et l'écran propose « Lire avec Claude à la place ? » si la lecture échoue ; formulaire « Nouvelle recette » pré-rempli.
What the next session should know that no file says: rien n'a été essayé contre un vrai Ollama ni une vraie clé Anthropic (tout est simulé dans les tests) ; le premier essai de Pablo dira si le schéma `anyOf` passe chez Ollama (repli dans le README § Dépannage) et si le 32b est assez rapide. `docs/vision.md` § Architecture dit encore « reconnaissance d'image : à décider » : proposition de mise à jour faite à Pablo. Le lot B-2 de la revue de code reste prêt (`/forge fix batch B-2 of epics/sweeps/code-2026-12-04.md`).

# Next task prompt

> Le mot laissé à la prochaine session : du contexte seulement, un paragraphe. Ce qui vient ensuite n'est jamais écrit ici : `node forge/packs/core/tools/backlog.mjs next` le dit.

## Context

Last completed: /forge import-photo/T01-T03 (2026-12-06) — importer une recette depuis une photo : `POST /api/recipes/readings?reader=ollama|claude` rend un brouillon (rien d'enregistré), lu d'abord par Ollama sur le PC Windows de Pablo (`qwen3-vl:32b`, RTX 4090), et l'écran propose « Lire avec Claude à la place ? » si la lecture échoue ; formulaire « Nouvelle recette » pré-rempli.
What the next session should know that no file says: rien n'a été essayé contre un vrai Ollama ni une vraie clé Anthropic (tout est simulé dans les tests) ; le premier essai de Pablo dira si le schéma `anyOf` passe chez Ollama (repli dans le README § Dépannage) et si le 32b est assez rapide. `docs/vision.md` § Architecture dit encore « reconnaissance d'image : à décider » : proposition de mise à jour faite à Pablo. Le lot B-2 de la revue de code reste prêt (`/forge fix batch B-2 of epics/sweeps/code-2026-12-04.md`).
Last completed: /forge ci/T01 et nutrition/T03 (2026-12-06) — C-7 : workflow GitHub Actions `.github/workflows/ci.yml` (backend verify JDK 25, lint, areas-check, tests, build, e2e) ; C-5 : la clé d'un choix d'aliment garde les mots entre parenthèses (« farine (T45) » ≠ « farine (T110) » ≠ « farine »), sans repli ni migration.
What the next session should know that no file says: Pablo a dit (6 déc.) que `backend/data` ne contient que les données de départ (C-6, différé) ; une question reste ouverte sur les notes entre parenthèses (« beurre (pour le moule) » a sa propre clé). Le lot B-2 (pertes de saisie sur la fiche) est prêt : `/forge fix batch B-2 of epics/sweeps/code-2026-12-04.md`. Le push n'est fait que quand Pablo le demande.

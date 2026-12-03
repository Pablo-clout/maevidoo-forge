2026-12-03 · nutrition/T01 · API de composition nutritionnelle : table Ciqual 2025 embarquée, poids exacts ou estimés, rapprochement automatique, choix d'aliment retenu partout
  - La zone nutrition ne lit jamais les recettes : le front envoie les ingrédients (POST /api/nutrition/composition) — règle des zones
  - Choix d'aliment global, clé = mots du rapprocheur (articles, parenthèses, pluriel retirés) — pas encore de comptes ; la connexion ajoutera l'utilisateur à la clé
  - TextFold dans common.data (règle des couches inchangée) ; Ciqual en CSV chargé en mémoire, régénéré par tools/ciqual-import.mjs

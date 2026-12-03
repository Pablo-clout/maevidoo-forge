2026-12-03 · kitchen/T01 · Mode cuisine : écran Ingrédients puis une étape par écran en grand, portions ajustables, écran gardé allumé, lancé par « Cuisiner » sur la fiche
  - Zone kitchen activée avec son propre domaine qui lit GET /api/recipes/{id} — la règle des zones interdit d'importer recipes ; formatIngredient déplacé dans core/format (partagé)
  - Étape et portions dans l'adresse (?step=&servings=, replaceUrl) — on ne perd pas sa place au rechargement ; Back quitte le mode cuisine
  - Verrou d'écran pris seulement une fois la recette chargée, redemandé si le système le reprend — decided for you, undo : le prendre dans select()

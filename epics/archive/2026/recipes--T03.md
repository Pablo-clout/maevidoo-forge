2026-12-03 · recipes/T03 · Catégorie fixe, étiquettes libres et recherche sans accents dans Mes recettes, filtres dans l'adresse, migration des recettes existantes
  - Catégorie obligatoire parmi 7 codes (enum RecipeCategory), anciennes recettes en other — choix de Pablo (catégorie + étiquettes), liste à confirmer
  - Recherche sur une colonne search_text repliée (TextFold) + Specification, plutôt qu'une fonction SQL — portable H2/PostgreSQL, la base filtre et pagine
  - Recherche et étiquettes restent dans la zone recipes ; catalog reste planned — undo : déplacer quand un écran dédié existe

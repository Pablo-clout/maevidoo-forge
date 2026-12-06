2026-12-06 · import-photo/T01 · API de lecture d'une recette sur une photo : POST /api/recipes/readings rend un brouillon dans les limites du contrat, rien d'enregistré
  - Lecteur derrière business.RecipeReader, adaptateurs dans service (data ne peut pas voir business) — un autre lecteur se branche sans toucher la route
  - Brouillon nettoyé aux limites du contrat par RecipeReadingCleaner — le formulaire ne s'ouvre jamais avec une valeur que l'API refuserait
  - Clé Anthropic seulement dans l'environnement (ANTHROPIC_API_KEY), ni l'image ni le texte lu dans les logs

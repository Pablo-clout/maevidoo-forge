2026-12-04 · photos/T01 · API des photos d'une recette : envoi JPEG/PNG ≤ 5 Mo, vignette, couverture, suppression, 10 au plus, stockées en base
  - Photos dans la base (recipe_photo, BLOB), hors RecipeEntity : ni version ni editedAt ne bougent — une seule chose à sauvegarder, pas de formulaire rendu périmé
  - Verrou sur la ligne de la recette sans hausse de version pour tenir la limite de 10 ; positions non consécutives (couverture = avant la première)
  - max-swallow-size=50MB pour répondre 400 too_long au lieu de couper la connexion

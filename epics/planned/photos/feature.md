# Feature: Photos des recettes

## Meta
- code_root: .
- brief_source: []
- epic:

## Goal
- Vision § 3 « Mes recettes : créer, modifier et supprimer une recette, avec ses ingrédients, ses étapes, ses portions **et ses photos** ».
- Pablo, carte du 2026-12-04 : « Photos des recettes — ajouter une ou plusieurs photos à une recette, visibles sur la fiche et dans la liste. Aucun service externe. »

## Scope (detailed)
- Ajouter une photo à une recette (appareil photo ou galerie du téléphone), jusqu'à 10 ; la voir en grand ; la mettre en couverture ; la supprimer.
- La couverture (première photo) en haut de la fiche et en vignette dans la liste.

## Out of scope
- Reconnaissance des ingrédients sur photo (idée existante, plus tard). Recadrage ou retouche. Photo par étape. Photos en mode cuisine.

## SSOT & refs
- Contrat : [docs/api-recipes.md § Photos of a recipe](../../../docs/api-recipes.md) — écrit au plan, figé pendant la construction.
- Vision : [docs/vision.md](../../../docs/vision.md) § 2 (« on ne perd jamais une recette ni une saisie »), § 5.
- Tâches : [T01 — API](T01/task.md), [T02 — écrans](T02/task.md).

## Decisions & risks
- 2026-12-04 · Plusieurs photos (0..10), la première = couverture. Carte de Pablo. applies to: all
- 2026-12-04 · Les photos se gèrent sur la fiche, une par une, enregistrées tout de suite — pas dans le formulaire : rien n'est perdu si l'onglet se ferme, et une photo ne rend pas périmé un formulaire ouvert (ni `version` ni `editedAt` ne bougent). Undo : déplacer la gestion dans le formulaire. applies to: all
- 2026-12-04 · Stockage dans la base (H2, table `recipe_photo`, BLOB), pas sur disque : une seule chose à sauvegarder. Undo : migration vers des fichiers. applies to: T01
- 2026-12-04 · Le front réduit l'image avant l'envoi (JPEG ≤ 1600 px, qualité 0,85) ; le serveur fait la vignette (≤ 320 px). JPEG et PNG seulement côté serveur (le front envoie toujours du JPEG ; HEIC est décodé par le navigateur avant). applies to: all
- 2026-12-04 · T01 et T02 sortent dans la même branche et la même PR. applies to: all

## Notes
- sizing: 2 tasks — l'API (backend/) et les écrans (frontend/) ne partagent aucun fichier ; le contrat est écrit au plan.

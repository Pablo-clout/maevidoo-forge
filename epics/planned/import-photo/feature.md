# Feature: Importer une recette depuis une photo

## Meta
- code_root: .
- brief_source: []
- epic:

## Goal
Demande de Pablo (6 déc. 2026, fil « Importer une recette depuis une photo ») :
> « j'aimerais ajouter une fonctionnalité qui me permet de faire la photo d'une recette écrite dans un livre ou sur un feuille à la main et de l'importé dans l'application et que le formulaire sois pré-rempli »

## Scope (detailed)
- Prendre (ou choisir) la photo d'une recette : page de livre imprimée ou feuille écrite à la main.
- L'API lit la photo et rend un brouillon de recette (titre, portions, catégorie, ingrédients avec quantité/unité/nom, étapes, étiquettes) — **rien n'est enregistré**.
- Le formulaire « Nouvelle recette » s'ouvre pré-rempli ; Pablo corrige puis enregistre comme d'habitude (mêmes règles : titre + portions + ≥ 1 ingrédient + ≥ 1 étape).

## Out of scope
- Garder la photo lue comme photo de la recette (c'est une page de livre, pas le plat) — idée si Pablo le veut.
- Plusieurs photos pour une même recette (recette sur deux pages) — idée.
- Lecture hors ligne (OCR local) : écartée par Pablo le 6 déc.
- **Ollama d'abord, Claude sur demande** (Pablo, 6 déc. 18:33) : la lecture passe par Ollama sur son PC ; si elle échoue, l'app demande s'il faut relire avec Claude — applies to: T03 (T01, T02 modifiés par T03). Undo : `?reader=claude` par défaut.

## Decisions & risks
- **Lecture par Claude (API Anthropic, vision)**, appelée par le serveur, jamais par le navigateur — applies to: T01, T02. Décidé par Pablo (carte du 6 déc. 2026, option « Claude (API Anthropic) ») : lit l'écrit à la main ; la photo part chez Anthropic. Undo: remplacer l'implémentation de `RecipeReader` (T01) ; T02 ne change pas.
- **Clé API sur le serveur seulement** (`ANTHROPIC_API_KEY`, propriété `maevidoo.reading.api-key`), jamais dans le front ni dans le dépôt — applies to: T01. Sans clé, l'API répond 503 `reading_unavailable` et l'app le dit ; le reste de l'app marche — applies to: T01, T02.
- **Le brouillon n'est jamais enregistré par l'API** : seul « Enregistrer » du formulaire crée la recette — applies to: T01, T02.
- **Le brouillon respecte les limites du contrat** (longueurs, 100 ingrédients, etc.) : le serveur coupe ou écarte ce qui dépasse, pour que le formulaire ne s'ouvre jamais avec une valeur que l'API refuserait sans que Pablo l'ait tapée — applies to: T01.
- Risque : une lecture prend 5 à 30 s ; l'écran le dit et reste utilisable — applies to: T02.
- **Contrat** : docs/api-recipes.md § Reading a recipe from a photo écrit par T01, paragraphe « Front end » par T02 — applies to: T01, T02.

## SSOT & refs
- Contrat : [docs/api-recipes.md](../../../docs/api-recipes.md) § Reading a recipe from a photo (écrit par T01).
- Vision : [docs/vision.md](../../../docs/vision.md) — § Architecture « service de reconnaissance d'image : à décider » : proposition de changement dans le rapport, Pablo accepte.

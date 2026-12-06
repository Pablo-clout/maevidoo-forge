# Task: API de lecture d'une recette sur une photo (brouillon, rien d'enregistré)

## Meta
- status: planned
- type: feature
- ceremony: standard
- ceremony_reason: nouveau service extérieur (API Anthropic) et un secret côté serveur, nouvelle dépendance Maven ; pas de migration ni de donnée enregistrée
- ceremony_override: none
- depends_on: []
- areas: [recipes]
- product_class: standard
- orient: done
- brief_source: []

## Goal
Pablo : « faire la photo d'une recette écrite dans un livre ou sur une feuille à la main et l'importer dans l'application, et que le formulaire soit pré-rempli ». Cette tâche : l'API qui reçoit la photo et rend le brouillon de recette lu.

## Boundary / non-goals
- Rien n'est enregistré (ni recette, ni photo). Pas d'écran (T02).
- Pas d'OCR local, pas d'appel du navigateur vers Anthropic.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | `POST /api/recipes/readings` (multipart, part `file`, JPEG ou PNG ≤ 5 Mo) rend 200 `RecipeReading` avec ce que la photo contient : titre, portions, catégorie, ingrédients (quantité, unité, nom), étapes, étiquettes ; champs non lus = `null` ou liste vide | test du contrôleur avec un `RecipeReader` factice ; test du lecteur Claude avec une réponse de l'API simulée (pas d'appel réseau en test) |
| AC-2 | Le brouillon respecte les limites du contrat (§ Limits) : textes coupés à leur longueur maximale, listes coupées à leur maximum, quantité hors bornes → `null`, plus de 3 décimales → arrondie, portions hors 1..100 → `null`, catégorie inconnue → `null`, lignes vides écartées ; ingrédient sans nom → écarté ; unité vide → `null` ; étiquette : virgule → coupée en plusieurs, vide écartée, nettoyée et doublons fusionnés avant de couper à 10 | tests unitaires du nettoyage |
| AC-3 | Fichier absent → 400 `invalid_input` `required` sur `file` ; ni JPEG ni PNG, ou illisible → `format` ; > 5 Mo → `too_long` (mêmes codes que les photos) | tests du contrôleur |
| AC-4 | Aucune clé configurée → 503 `reading_unavailable` ; Anthropic en échec, délai dépassé ou refus → 502 `reading_failed` ; photo où aucune recette n'est lue (ni titre, ni ingrédient, ni étape) → 422 `no_recipe_found` | tests avec lecteur factice et réponses simulées |
| AC-5 | La clé vient de `maevidoo.reading.api-key` (défaut : variable `ANTHROPIC_API_KEY`), jamais écrite dans le dépôt ni dans un log, et ni l'image ni le texte lu dans les logs ; modèle et délai réglables (`maevidoo.reading.model`, défaut `claude-opus-5-5` ; `maevidoo.reading.timeout`, défaut 60 s) | lecture du code + test de configuration |
| AC-6 | Les textes d'erreur viennent de `messages.properties` ; codes d'erreur dans un enum (pas de chaîne magique) ; découpage api/business/data/service et `ZoneBordersTest`/`LayerBordersTest` verts | `mvn -q -f backend/pom.xml verify` |
| AC-7 | `docs/api-recipes.md` a une section « Reading a recipe from a photo » : route, corps, `RecipeReading`, codes, limites, configuration | le fichier |

## Shared shapes
- Route : `POST /api/recipes/readings`, `multipart/form-data`, part `file` (`Upload.FILE_PART`).
- Réponse 200 (JSON) :
  ```ts
  type RecipeReading = {
    title: string | null; servings: number | null; category: Category | null;
    ingredients: { quantity: number | null; unit: string | null; name: string }[];
    steps: { text: string }[];
    tags: string[];
  };
  ```
- Erreurs (`ErrorBody`, champ `code`) : 400 `invalid_input` (field `file` : `required` | `format` | `too_long`), 422 `no_recipe_found`, 502 `reading_failed`, 503 `reading_unavailable`.

## Touches
- T02 appelle cette route et remplit le formulaire avec `RecipeReading`.
- alone: rien ne change pour un utilisateur (une route de plus que personne n'appelle).

## For the owner
- Clé API Anthropic à poser sur le serveur (`ANTHROPIC_API_KEY`) ; en attendant, 503 `reading_unavailable`.
- La route est ouverte comme le reste de l'API (l'app n'a pas d'authentification) ; chaque lecture coûte quelques centimes sur la clé de Pablo ; pas de limite de débit (à revoir si l'app est exposée sur Internet).
- La photo est envoyée à Anthropic, qui la garde selon ses conditions d'utilisation de l'API.

## Load
- docs/api-recipes.md — tout : le contrat que la route rejoint (limites, codes, ErrorBody, § Photos pour l'envoi de fichier)
- backend/src/main/java/app/maevidoo/recipes/service/RecipePhotoController.java + business/PhotoService.java, PhotoImage.java — envoi multipart et contrôle JPEG/PNG à réutiliser
- backend/src/main/java/app/maevidoo/recipes/business/RecipeValidator.java + RecipeErrorCode.java — limites et codes existants
- backend/src/main/java/app/maevidoo/common/service/ErrorHandler.java + common/business/ErrorKind.java — statut par type d'erreur
- skill claude-api, java/claude-api/README.md (SDK `com.anthropic:anthropic-java`, images, sorties structurées, `fallbacks`)
- stack (hors budget) : forge/packs/java/personas + forge/packs/java/rules/architecture.md, coding-standard.md, library-first.md
- left out: forge/packs/core/rules/areas.md (une seule zone, chemins connus)

## Reuse / prior art
- Already exists?: partly
- Candidate paths: `PhotoImage.detect` (JPEG/PNG par le contenu), `Upload.FILE_PART`, limites de `RecipeValidator`, `InvalidInputException`/`FieldError`, `ErrorHandler`.

## DoD
- [ ] All AC ids above have evidence
- [ ] Reuse decision recorded in `notes.md`
- [ ] Tests / commands evidenced (`mvn -q -f backend/pom.xml verify`)

## Gate
- [x] Human approved plan (Go) — Pablo, carte « Qui lit la photo » → Claude, 2026-12-06 (valant Go du plan annoncé dans le fil)

## Notes
- means: Claude Opus 5.5 avec image en base64 et sortie structurée (schéma JSON de `RecipeReading`), `fallbacks` côté serveur activés — because lit l'écrit à la main et rend directement la forme du formulaire.
- assumption: la photo est déjà réduite par le front (JPEG ≤ 1600 px) ; le serveur accepte quand même jusqu'à 5 Mo.
- assumption: la catégorie et les étiquettes sont proposées par le modèle si la photo le permet ; sinon `null` / vide.
- assumption: les textes restent dans la langue de la photo (pas de traduction).

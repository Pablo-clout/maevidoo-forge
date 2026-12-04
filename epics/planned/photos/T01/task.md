# Task: API des photos d'une recette

## Meta
- status: in_progress
- type: feature
- ceremony: governed
- ceremony_reason: auto — migration (nouvelle table) et contrat d'API nouveau ; worker_tier fast
- ceremony_override: none
- depends_on: []
- areas: [recipes, shared:backend-resources, shared:backend-common]
- product_class: standard
- orient: done
- brief_source: []

## Goal
- Pablo (carte du 2026-12-04) : « Ajouter une ou plusieurs photos à une recette, visibles sur la fiche et dans la liste. Aucun service externe. »
- Cette tâche : l'API qui garde les photos, sur le contrat [docs/api-recipes.md § Photos of a recipe](../../../../docs/api-recipes.md).

## Boundary / non-goals
- Rien dans `frontend/`. Pas de redimensionnement de l'image entière (le front l'envoie déjà réduite) ; seule la vignette est calculée.

## Acceptance criteria

| Id | Behaviour | Evidence |
|----|-----------|----------|
| AC-1 | `POST /api/recipes/{id}/photos` (multipart, part `file`) garde un JPEG ou PNG reconnu par son contenu et décodable, ≤ 5 MB, et répond 201 `PhotoList` (la nouvelle en dernier) ; la vignette JPEG ≤ 320 px est faite à l'envoi. | test d'API |
| AC-2 | Refus en 400 `invalid_input` : sans part ou vide → `required` sur `file` ; ni JPEG ni PNG, ou indécodable → `format` ; > 5 MB (limite multipart comprise, jamais un 500 ni un 413) → `too_long` ; déjà 10 photos → `list_too_long` sur `photos`. Recette inconnue → 404 `recipe_not_found`. | tests d'API |
| AC-3 | `GET …/photos/{photoId}?size=full\|thumbnail` renvoie les octets avec le bon `Content-Type` et `Cache-Control: private, max-age=31536000, immutable` ; photo inconnue ou d'une autre recette → 404 `photo_not_found` ; `size` inconnu → 400 `format` sur `size`. | tests d'API |
| AC-4 | `PUT …/{photoId}/cover` met la photo en tête, les autres gardent leur ordre ; `DELETE …/{photoId}` la retire, la suivante devient la couverture ; les deux répondent 200 `PhotoList`. Ni `version` ni `editedAt` de la recette ne changent. | tests d'API |
| AC-5 | `Recipe.photos` (couverture d'abord, `[]` sans photo) et `RecipeSummary.coverPhotoId` (null sans photo) ; la liste ne fait pas une requête par recette pour la couverture. Supprimer la recette supprime ses photos. | tests d'API + test de requêtes |
| AC-6 | Migration Flyway `V5__recipes_photos.sql` (table `recipe_photo`), appliquée sur une base existante sans perte ; `ddl-auto=validate` passe. Codes d'erreur par enum (`RecipeErrorCode.PHOTO_NOT_FOUND`), textes dans `messages.properties`, couches api/business/data/service respectées. | `mvn -q -f backend/pom.xml verify` (ZoneBordersTest, LayerBordersTest) |

## Shared shapes
- Le contrat HTTP : [docs/api-recipes.md § Photos of a recipe](../../../../docs/api-recipes.md) — **figé pendant la construction** (ne pas l'éditer ; un écart = une question).

## Touches
- T02 lit cette API (il la simule dans ses tests ; il n'attend pas T01). T01 n'édite rien de `frontend/`.
- alone: `Recipe` et `RecipeSummary` portent deux champs de plus, ignorés par l'app actuelle ; rien ne change pour l'utilisateur.

## For the owner
-

## Load
- forge/packs/java/rules/architecture.md — découpage api/business/data/service
- forge/packs/java/rules/coding-standard.md — code Java
- docs/api-recipes.md (tout, et § Photos of a recipe) — le contrat
- backend/src/main/java/app/maevidoo/recipes/ (service/RecipeController, business/RecipeService, RecipeErrorCode, data/RecipeEntity) — où s'insère le travail
- backend/src/main/java/app/maevidoo/common/service/ErrorHandler.java — erreurs, multipart trop gros
- backend/src/test/java/app/maevidoo/recipes/service/RecipeApiTest.java — le style des tests d'API
- backend/src/main/resources/db/migration/ + application.properties + messages.properties
- left out: forge/packs/java/rules/library-first.md (ImageIO du JDK suffit pour la vignette)

## Reuse / prior art
- Already exists?: no
- Candidate paths: `common.business.InvalidInputException`/`FieldError`, `common.api.FieldCode`, `RecipeController.parseId`, `common.service.ErrorHandler`.

## Visual (UI only)
- visual_fidelity: none

## DoD
- [ ] All AC ids above have evidence
- [ ] Tests / commands evidenced

## Gate
- [x] Human approved plan (Go) — gate: Go — carte de Pablo, 2026-12-04

## Notes
- assumption: 10 photos au plus, 5 MB par photo — assez pour un plat, et la base reste petite.
- assumption: une photo ne change pas `editedAt` (la liste n'est pas triée dessus ; la fiche ne l'affiche pas).

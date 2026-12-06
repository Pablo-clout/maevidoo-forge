# Task notes: import-photo/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- Written by main, or by the Orient agent on a large area (forge/packs/core/personas/orient.md). One fact per line; sub-bullets under a field are fine. -->
- Request (one line): photo d'une recette (livre ou manuscrite) → formulaire « Nouvelle recette » pré-rempli ; ici l'API de lecture.
- code_root: backend/
- Briefs / visual refs read:
- Locations: recipes/service/RecipePhotoController.java (multipart, `Upload.FILE_PART`) · recipes/business/PhotoImage.java (`detect` JPEG/PNG) · recipes/business/RecipeValidator.java (limites) · common/service/ErrorHandler.java · resources/application.properties (multipart 5MB/6MB) · docs/api-recipes.md
- Already exists? / reuse candidates: aucun appel à un service extérieur dans le back ; aucune dépendance Anthropic. Réutiliser détection d'image, codes de champ `FieldCode`, `InvalidInputException`.
- Existing flows on the screen or module touched: <!-- what a user can already do there — author and testers check they still work -->
- Recommended location for new work: `recipes.api.RecipeReading` ; `recipes.business.RecipeReadingService` + interface `RecipeReader` + nettoyage aux limites ; `recipes.data.ClaudeRecipeReader` (adaptateur) ; `recipes.service.RecipeReadingController`.
- Closed work checked: <!-- only when the request builds on earlier work: `backlog.mjs show <feature>/<task-id>` — still true in the code? (path:line) -->
- Navigation gaps: <!-- what could not be found in the repo -->
- Questions for Align: lecteur (Claude / OCR local / les deux) — carte posée à Pablo le 2026-12-06, recommandé Claude.

## Ground
<!-- Optional. Facts checked in the repo: types, APIs, tests that lock behaviour (path:line). -->
-

## Product lenses
<!-- Filled by /forge (main) at planning — workers leave it alone. Load-trace (product-lenses.md) and any `omitted: <brief section> — <reason>` lines (brief-fidelity.md). -->
- class: standard
- loaded: UX (attente longue, échecs) pour T02 ; BO : coût par lecture (quelques centimes) signalé à Pablo

## Plan
<!-- Code writes this BEFORE the first product-code edit. A few lines; one line for a one-line fix. The mend appends `### Mend`. -->
- Approach:
  1. `pom.xml` : dépendance `com.anthropic:anthropic-java:3.17.0` (Go du plan, ceremony_reason).
  2. Erreurs : `ErrorKind` gagne `UNPROCESSABLE` (422), `UPSTREAM_FAILED` (502), `UNAVAILABLE` (503) ; `ErrorHandler.status` les mappe ; `RecipeErrorCode` gagne `NO_RECIPE_FOUND`, `READING_FAILED`, `READING_UNAVAILABLE` ; `RecipeReadingException` (business) porte l'un d'eux ; textes dans `messages.properties`.
  3. Business : `RecipeReader` (interface : image + format → `RawRecipeReading`, brut), `RecipeReadingCleaner` (AC-2, limites de `RecipeValidator` réutilisées), `RecipeReadingService` (contrôle du fichier required/too_long/format → lecteur → nettoyage → 422 si rien lu).
  4. Api : record `RecipeReading` (forme partagée).
  5. Service : `RecipeReadingController` (`POST /api/recipes/readings`, part `file`), `ClaudeRecipeReader` (adaptateur SDK, endpoint beta : image base64, sortie structurée JSON schema, effort LOW, `fallbacks` default + beta `server-side-fallback-2026-07-01`, `stop_reason` refusal/max_tokens → `reading_failed`), `ReadingProperties` (`maevidoo.reading.api-key|model|timeout`, `toString` sans la clé).
     L'adaptateur va dans `service` et non `data` : `LayerBordersTest.dataUsesOnlyApi` interdit à `data` d'implémenter une interface de `business` (l'Orient proposait `data`).
  6. Config : `application.properties` (`${ANTHROPIC_API_KEY:}`, modèle, 60s) ; `application-test.properties` force une clé vide (jamais de réseau en test).
  7. Tests : nettoyage (unitaire), service (lecteur factice), contrôleur MockMvc (`@MockitoBean RecipeReader`) + un test sans mock (clé vide → 503), adaptateur Claude (réponse simulée désérialisée par `ObjectMappers`, client Mockito pour les échecs), configuration.
  8. `docs/api-recipes.md` § Reading a recipe from a photo.
- Files to touch: backend/pom.xml · common/business/ErrorKind.java · common/service/ErrorHandler.java · recipes/business/{RecipeErrorCode, RecipeReader, RawRecipeReading, RecipeReadingCleaner, RecipeReadingService, RecipeReadingException, PhotoImage (+`decodes`)}.java · recipes/api/RecipeReading.java · recipes/service/{RecipeReadingController, ClaudeRecipeReader, ReadingProperties}.java · resources/application.properties, messages.properties · test/resources/application-test.properties · docs/api-recipes.md
- Places concerned (`ErrorKind` change): `ErrorHandler.status` switch — change (exhaustif, le compilateur le garantit) ; `CommonErrorCode`/`RecipeErrorCode` — no change aux codes existants.
- Reuse: `PhotoImage.detect` + décodage (`decodeReduced`) pour `format` ; `Upload.FILE_PART` ; clés `error.recipe.photo.file.required|format`, `error.upload.file.too_long` ; `PhotoService.MAX_BYTES|MAX_MEGABYTES` ; limites `RecipeValidator.*_MAX`, `cleanTag`, `normalize` ; `InputText.trim` ; `RecipeCategory.fromCode` ; `ErrorHandler` (multipart > 5 Mo déjà → `too_long`).

## Decisions
- [2026-12-06] `ClaudeRecipeReader` dans `recipes.service`, pas `recipes.data` — `LayerBordersTest.dataUsesOnlyApi` interdit à `data` de voir `business`, donc d'implémenter `RecipeReader` ; `service` est la couche de câblage.
- [2026-12-06] Aucune nouvelle tentative du client (`maxRetries 0`) — `maevidoo.reading.timeout` reste l'attente maximale réelle de Pablo ; il relance lui-même.
- [2026-12-06] `ErrorKind` gagne `UNPROCESSABLE`/`UPSTREAM_FAILED`/`UNAVAILABLE` (422/502/503) — le seul endroit qui connaît les statuts reste `ErrorHandler`.

## Failed approaches
- [2026-12-06] arrondi d'une quantité minuscule par `setScale` — `1E-1000000000` fait déborder `BigInteger` (test rouge) ; corrigé : comparée d'abord au plus petit kept (`0.0005`).

## Code handoff
### Build — 2026-12-06
- read: docs/api-recipes.md (tout) · RecipePhotoController.java, PhotoService.java, PhotoImage.java · RecipeValidator.java, RecipeErrorCode.java · ErrorHandler.java, ErrorKind.java · skill claude-api java/claude-api/README.md + tool-use.md § Structured Output + shared/tool-use-concepts.md § JSON Schema Limitations · forge/packs/java/personas/architect.md, rules/architecture.md, coding-standard.md, library-first.md · not read: forge/packs/core/rules/areas.md — laissé hors du § Load par le plan (une zone, chemins connus)
- exposes: `POST /api/recipes/readings` (multipart, part `file`) → 200 `RecipeReading` `{ title: string|null; servings: number|null; category: Category|null; ingredients: {quantity: number|null; unit: string|null; name: string}[]; steps: {text: string}[]; tags: string[] }` (jamais de champ absent : `null` ou `[]`) · erreurs `ErrorBody.code` : 400 `invalid_input` (`file` : `required` | `format` | `too_long`), 422 `no_recipe_found`, 502 `reading_failed`, 503 `reading_unavailable` · Java : `app.maevidoo.recipes.api.RecipeReading`, `business.RecipeReader` (interface à remplacer pour changer de lecteur), `business.RecipeReadingService`, `business.RecipeReadingCleaner`, `business.RecipeErrorCode.{NO_RECIPE_FOUND, READING_FAILED, READING_UNAVAILABLE}`, `common.business.ErrorKind.{UNPROCESSABLE, UPSTREAM_FAILED, UNAVAILABLE}` · config `maevidoo.reading.api-key|model|timeout` · contrat : docs/api-recipes.md § Reading a recipe from a photo (phrase « Front end: written by import-photo/T02. » à remplacer par T02).
- Summary: dépendance `com.anthropic:anthropic-java:3.17.0` ; `RecipeReadingController` → `RecipeReadingService` (contrôle du fichier comme une photo : mêmes clés, `PhotoImage.detect` + nouveau `PhotoImage.decodes`) → `RecipeReader` → `RecipeReadingCleaner` (AC-2, constantes de `RecipeValidator`) → 422 si ni titre ni ingrédient ni étape. `ClaudeRecipeReader` : endpoint beta, image base64, `system` = consignes, sortie structurée (schéma JSON construit depuis `RecipeCategory`), effort MEDIUM, `fallbacksDefault()` + beta `server-side-fallback-2026-07-01`, `stop_reason` ≠ `end_turn` (refusal, max_tokens…) → `reading_failed`, toute exception du client → `reading_failed` ; seuls le statut HTTP / le stop_reason / la classe d'exception sont journalisés. `ReadingProperties.toString` masque la clé. `RecipePhotoController.bytes` devenu package-private et réutilisé.
- loaded during the work: anthropic-java-core 3.17.0 (javap) — noms exacts des builders beta (`fallbacksDefault`, `BetaJsonOutputFormat.Schema`, `BetaStopReason`) ; LayerBordersTest/ZoneBordersTest — emplacement de l'adaptateur ; MessagesTest — clés écrites entières.
- assumption: les consignes envoyées au modèle (`ClaudeRecipeReader.INSTRUCTIONS`) restent une constante Java en anglais — ce n'est pas un texte pour une personne (jamais affiché), comme une requête SQL ; pas dans messages.properties.
- assumption: portions lues non entières (2.5) → `null` (la tâche dit « hors 1..100 → null » ; un non-entier ne peut pas être enregistré non plus).
- assumption: une quantité qui s'arrondit à 0 (< 0.0005) → `null` ; catégorie lue comparée sans espaces ni casse.
- assumption: le contrôle `format` décode l'image (comme pour une photo) avant d'appeler Claude : une image cassée ne coûte rien.
- Left as follow-up: (1) l'API Anthropic refuse une image de plus de ~5 Mo en base64 (≈ 3,75 Mo de fichier) → une photo de 3,75 à 5 Mo envoyée telle quelle répondrait 502 `reading_failed` ; sans effet avec le front (JPEG ≤ 1600 px, quelques centaines de ko) — réduire côté serveur si un autre client apparaît. (2) Ledger C-10 (aucun contrôle d'origine) vaut aussi pour `/readings`, où chaque appel coûte quelques centimes : une page tierce ouverte dans le navigateur de Pablo pourrait déclencher des lectures — pour le propriétaire. (3) Le SDK journalise requêtes/réponses si la variable `ANTHROPIC_LOG=debug` est posée : ne pas la poser en production.
- Backlog picked up: none (C-10 lu, non corrigé : décision globale, pas S local).

## Self-check
### Build — PASS
- Plan written before the first code edit: yes (§ Plan, avant `pom.xml`)
- Commands run: tests de la zone avant la première édition (`mvn test -Dtest='app/maevidoo/recipes/**/*,LayerBordersTest,ZoneBordersTest'`) → exit 0 · `JAVA_HOME=/opt/jdk25 mvn -q -f backend/pom.xml verify` → exit 0, 38 suites, 287 tests, 0 échec, 0 erreur (puis `ClaudeRecipeReaderTest` relancé après l'ajout d'un test : 9/9) · `npm --prefix frontend test`/lint : not run — aucun fichier front touché.
- AC-1: `RecipeReadingApiTest.answersTheDraftReadWithinTheLimits` / `fieldsNotReadAreNullOrEmpty` (lecteur factice, base inchangée) ; `ClaudeRecipeReaderTest.readsTheStructuredAnswer` (réponse API simulée en JSON, désérialisée par le SDK, sans réseau) + `theRequestSendsTheImageTheModelTheSchemaAndTheRefusalFallbacks` → vert.
- AC-2: `RecipeReadingCleanerTest` (28 cas : coupes, emoji à la limite, listes, quantités hors bornes/arrondies, portions, catégorie, étiquettes coupées aux virgules/fusionnées puis 10, et un brouillon nettoyé passe `RecipeValidator.validate`) → vert.
- AC-3: `RecipeReadingApiTest.noFilePartIsRequired|anEmptyFileIsRequired|aFileThatIsNotAReadableJpegOrPngIsFormat|aFileOverFiveMegabytesIsTooLong` + `RecipeReadingServiceTest` ; la limite multipart réelle (> 5 Mo) passe par le même `ErrorHandler.uploadTooLong` que les photos (`RecipePhotoUploadLimitTest`) → vert.
- AC-4: `RecipeReadingApiTest.aPhotoWithoutRecipeIs422NoRecipeFound|aFailedReadingIs502ReadingFailed|aReaderWithoutKeyIs503ReadingUnavailable` ; `ClaudeRecipeReaderTest.aRefusalACutAnswerOrAnUnreadableOneIsReadingFailed|aTimeoutOrANetworkFailureIsReadingFailed|withoutAKeyEveryReadingIsUnavailable` ; `RecipeReadingConfigurationTest.withoutAKeyTheRouteAnswers503ReadingUnavailable` (vrai lecteur, sans mock) → vert.
- AC-5: `RecipeReadingConfigurationTest` (`${ANTHROPIC_API_KEY:}`, modèle `claude-opus-5-5`, 60 s) ; `ClaudeRecipeReaderTest.theKeyNeverAppearsInThePrintedSettings` ; lecture du code : `grep -n "LOG\." ClaudeRecipeReader.java` → 5 lignes, aucune ne cite clé, image ni texte ; test-profile force une clé vide → aucun appel réseau en test.
- AC-6: textes dans messages.properties (`MessagesTest` vert) ; codes dans `RecipeErrorCode` ; `LayerBordersTest`, `ZoneBordersTest` verts dans `verify`.
- AC-7: docs/api-recipes.md § Reading a recipe from a photo (route, corps, `RecipeReading`, codes, limites, durée, configuration) + phrase T02.
- Neighbour flows used in the running app: none run in the app — photos d'une recette (`RecipePhotoController`, dont `bytes` a changé de visibilité) couvertes par `RecipePhotoApiTest`/`RecipePhotoUploadLimitTest` verts avant → après ; aucun réseau Anthropic utilisable sans clé.
- UI probe: n/a — no UI touched

## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:

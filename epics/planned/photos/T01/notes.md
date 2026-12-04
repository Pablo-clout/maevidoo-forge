# Task notes: photos/T01

> **Agent working file.** Orient, Code and Debug append their section here — one writer at a time; each author of a team writes only the `notes.md` of its own task.
> Humans read `task.md`. This file is disposable: the close keeps one sentence and at most three decisions of it (`backlog.mjs close`), and deletes it.
> Leave a section empty when the task does not use it.

## Orient
<!-- Written by main, or by the Orient agent on a large area (forge/packs/core/personas/orient.md). One fact per line; sub-bullets under a field are fine. -->
- Request (one line):
- code_root:
- Briefs / visual refs read:
- Locations: <!-- path — why relevant -->
- Already exists? / reuse candidates:
- Existing flows on the screen or module touched: <!-- what a user can already do there — author and testers check they still work -->
- Recommended location for new work:
- Closed work checked: <!-- only when the request builds on earlier work: `backlog.mjs show <feature>/<task-id>` — still true in the code? (path:line) -->
- Navigation gaps: <!-- what could not be found in the repo -->
- Questions for Align: <!-- product decisions left open — main asks the human -->

## Ground
<!-- Optional. Facts checked in the repo: types, APIs, tests that lock behaviour (path:line). -->
-

## Product lenses
<!-- Filled by /forge (main) at planning — workers leave it alone. Load-trace (product-lenses.md) and any `omitted: <brief section> — <reason>` lines (brief-fidelity.md). -->
- class: micro | standard | complex
- loaded:

## Plan
<!-- Code writes this BEFORE the first product-code edit. A few lines; one line for a one-line fix. The mend appends `### Mend`. -->
- Approach:
  1. Migration `V5__recipes_photos.sql`: `recipe_photo` (id identity, recipe_id FK ON DELETE CASCADE, position, format, content BYTEA, thumbnail BYTEA), unique (recipe_id, position). Positions are not contiguous: a new photo takes max+1, the cover takes min-1, a delete just removes the row — no bulk shifting, the order of the others never moves.
  2. `data`: `RecipePhotoEntity` (not mapped on `RecipeEntity`: loading a recipe never loads image bytes) + `RecipePhotoRepository` with scalar/constructor queries (ids of a recipe in order, cover id per recipe for a page in ONE query, bytes of one size), and `RecipeRepository.findLockedById` (PESSIMISTIC_WRITE, no version increment) to serialise add/cover on one recipe (10-photo cap under concurrency).
  3. `api`: `PhotoRef`, `PhotoList`, `PhotoFormat` (jpeg/png + media type), `PhotoSize` (full/thumbnail), `PhotoContent` (format + bytes); `Recipe.photos`, `RecipeSummary.coverPhotoId`; `common.api.Upload.FILE_PART = "file"`.
  4. `business`: `PhotoImage` (detect JPEG/PNG by magic bytes, decode with ImageIO with source subsampling, refuse > 100 MP as `format`, make the ≤ 320 px JPEG thumbnail); `PhotoService` (add, read, cover, delete; collects `required`/`too_long`/`format` on `file` and `list_too_long` on `photos`); `RecipeErrorCode.PHOTO_NOT_FOUND` + `PhotoNotFoundException`; `RecipeService.read/edit/list` map photos and cover ids.
  5. `service`: `RecipePhotoController` (multipart part `file`, `?size=`, Cache-Control constant); `ErrorHandler` maps `MaxUploadSizeExceededException` → 400 `invalid_input`, `too_long` on `file`.
  6. Config: `spring.servlet.multipart.max-file-size=5MB` (= 5 242 880, checked equal to the Java constant by a test), `max-request-size=6MB`.
  7. Tests: `RecipePhotoApiTest` (MockMvc, AC-1..5), `RecipePhotoUploadLimitTest` (real Tomcat on a random port: multipart limit → 400 not 413/500), `RecipePhotoQueryCountTest` (Hibernate statistics: list statements constant), `RecipePhotosMigrationTest` (V5 on a v4 base with data), `PhotoImageTest` (unit).
- Files to touch: concerned places (`usages`: `new Recipe(` / `new RecipeSummary(` only in `RecipeMapper` → change; `RecipeService.read/create/edit/list` → change; `RecipeService.delete` → no change, FK cascade deletes photos; `RecipeController` → no change, new controller instead; `ErrorHandler` → change (upload limit); `messages.properties`, `application.properties` → change).
- Reuse: `InvalidInputException`/`FieldError`, `FieldCode`, `BusinessException`/`ErrorCode` pattern, `RecipeController.parseId` logic (copied as package helper shared by both controllers rather than duplicated), `ErrorHandler`, `RecipeApiTest.create/json`. ImageIO of the JDK for decode/thumbnail (no dependency).

### Mend
- One message key `error.upload.file.too_long` ("Le fichier envoyé ne doit pas dépasser {0} Mo.") used by both `PhotoService` and `ErrorHandler` (which quotes `MultipartProperties.maxFileSize` in MB); `error.recipe.photo.file.too_long` removed. `X-Content-Type-Options: nosniff` on the image responses of `RecipePhotoController`.

## Decisions
<!-- Only real ones — a choice a future reader could not guess from the code. The close keeps three at most. -->
- [2026-12-04] Positions of `recipe_photo` are not contiguous (new = max+1, cover = min-1, delete leaves a gap) — no bulk shifting, the unique (recipe_id, position) never breaks mid-update, the others keep their order by construction.
- [2026-12-04] Photo changes lock the recipe row (`PESSIMISTIC_WRITE`, no version increment) — the 10-photo cap and unique positions hold under concurrent uploads without touching `version`/`editedAt`.
- [2026-12-04] `server.tomcat.max-swallow-size=50MB` — without it Tomcat cuts the connection on a body more than 2 MB over the limit and the client sees a network error instead of the 400 `too_long` (measured: broken pipe on 8 MB).

## Failed approaches
<!-- Only when something was tried and dropped. -->
- [2026-12-04] tried the default Tomcat swallow size — an 8 MB upload got "broken pipe" on the client, not the 400.

## Code handoff
<!-- Leave out the lines that do not apply. The mend appends a `### Mend` block: what each finding became (fixed · decided for you: … (undo: …) · for the owner · disputed: both sides · left as follow-up). -->
### Build — 2026-12-04
- read: task.md, notes.md, forge/packs/core/personas/code.md, forge/project.md, AGENTS.md, forge/packs/java/rules/architecture.md, forge/packs/java/rules/coding-standard.md, docs/api-recipes.md (whole, and § Photos of a recipe), recipes/service/RecipeController, recipes/business/RecipeService + RecipeErrorCode + RecipeMapper + RecipeNotFoundException, recipes/data/RecipeEntity + TagEntity + RecipeRepository, common/service/ErrorHandler + JsonConfiguration, common/business/* , common/api/FieldCode + ErrorBody, RecipeApiTest, RecipeUnexpectedErrorTest, LayerBordersTest, ZoneBordersTest, MessagesTest, the migration tests, db/migration/*, application.properties, application-test.properties, messages.properties, areas.json · not read: forge/packs/java/rules/library-first.md — left out by § Load (no dependency added: JDK ImageIO only); docs/lessons.md — does not exist.
- exposes: `POST/GET/PUT …/cover/DELETE /api/recipes/{id}/photos[/{photoId}]` exactly as docs/api-recipes.md § Photos of a recipe; `PhotoList { photos: PhotoRef[] }`, `PhotoRef { id }`; `Recipe.photos` (cover first, `[]` when none, also in the POST/PUT recipe responses); `RecipeSummary.coverPhotoId` (number or JSON `null`, always present); error codes `photo_not_found` (404), `recipe_not_found` (404), `invalid_input` with `file`: `required`/`format`/`too_long`, `photos`: `list_too_long`, `size`: `format`; image GET headers `Content-Type: image/jpeg|image/png`, `Cache-Control: private, max-age=31536000, immutable`.
- Summary: migration `V5__recipes_photos.sql` (table `recipe_photo`, bytes in BYTEA, FK ON DELETE CASCADE, unique (recipe_id, position)); `RecipePhotoEntity`/`RecipePhotoRepository` (never mapped on `RecipeEntity`: reading a recipe or the list never loads bytes; covers of a page in one query); `PhotoService` (add/read/makeCover/delete, recipe row locked); `PhotoImage` (JPEG/PNG by magic bytes, ImageIO decode with subsampling, ≤ 320 px JPEG thumbnail on white); `RecipePhotoController`; `ErrorHandler` maps `MaxUploadSizeExceededException` → 400 `too_long` on `file` and other `MultipartException` → 400 `unreadable_request` (was a 500); `common.api.Upload.FILE_PART`; `RecipeErrorCode.PHOTO_NOT_FOUND`; French texts in messages.properties; multipart limits 5MB/6MB in application.properties (a test checks 5MB = `PhotoService.MAX_BYTES`).
- assumption: a non-numeric photo id is treated as an unknown photo (`photo_not_found`), the recipe being checked first (unknown recipe → `recipe_not_found`) — same rule as the recipe ids of the contract.
- assumption: `?size=` present but empty, or in another case (`FULL`), → 400 `format` on `size`; only an absent `size` means `full`.
- assumption: "decodable" is strict: a JPEG the decoder reads with warnings (truncated) is refused as `format`; an image of more than 100 megapixels is refused as `format` (decompression-bomb guard; the app sends ≤ 1600 px).
- assumption: with 10 photos already, the answer is `list_too_long` on `photos` (plus `required`/`too_long` on `file` when those also apply); the image is not decoded then.
- assumption: the thumbnail is never enlarged (an image smaller than 320 px keeps its size); a transparent PNG's thumbnail gets a white background.
- Contract note (not edited): the `too_long` raised by the server's multipart limit carries the generic message `error.upload.file.too_long` ("Le fichier envoyé est trop volumineux.") while the one raised by the service says "ne doit pas dépasser 5 Mo"; same `field`/`code`, so the front end (code only) sees no difference.
- Left as follow-up: a body over 50 MB still gets its connection cut by Tomcat after the 400 is written (client may see a network error); acceptable on a localhost-only API, revisit with the sign-in task. No concurrency test of two simultaneous uploads at 9 photos (the lock is in place; RecipeConcurrencyTest's style could cover it).
- Blocking questions: none.

### Mend
- Seams L2 (two French texts for `too_long` on `file`) → fixed: one key, one text, "5 Mo" in both paths (ErrorHandler.java, PhotoService.java, messages.properties).
- Real life unranked (no `nosniff` on images) → fixed: `X-Content-Type-Options: nosniff` on GET full and thumbnail (RecipePhotoController.java); no contract change.
- Not mine / not mended: restored-backup vs `immutable` cache (real life, decision 3) → for the owner, as the coordinator said.


## Self-check
<!-- PASS = the author's claim that the work is ready for the end review — not a verdict. The mend appends `### Mend` with the tests run and the reviewer's reproduction, now passing. -->
### Build — PASS
- Plan written before the first code edit: yes
- Commands run: `mvn -q -f backend/pom.xml verify` before the first edit → green; at the end `mvn -f backend/pom.xml verify` → 231 tests, 0 failures, BUILD SUCCESS (incl. ZoneBordersTest 4, LayerBordersTest 5, MessagesTest 1). Bite checks: removing the decoder-warning check, the 100 MP cap, the upload-limit handler, the single covers query (N+1) or using a version-incrementing lock each turned the matching test red.
- AC-1: RecipePhotoApiTest.uploadKeepsJpegAndPngTheNewOneLast (201 PhotoList, new photo last, PNG sent as `image/jpeg` named .jpg recognised as PNG, full bytes identical, thumbnails 320×180 and 160×320 JPEG); aPhotoOfExactlyFiveMegabytesIsKept (5 242 880 bytes → 201); PhotoImageTest (6 thumbnail sizes, never enlarged, white background).
- AC-2: RecipePhotoApiTest.missingOrEmptyFileIsRequired (empty file, other part only, text field `file`, no body, JSON body), notAJpegNorAPngOrUndecodableIsFormat (GIF, text, JPEG start then garbage, truncated JPEG), overFiveMegabytesIsTooLong, theEleventhPhotoIsRefused (`list_too_long` on `photos`), unknownRecipeGives404RecipeNotFoundOnEveryPhotoRoute; RecipePhotoUploadLimitTest on real Tomcat: 5 MB+1, 6 MB+1, 8 MB, 20 MB → 400 `too_long` on `file` (problem+json, never 413/500), exactly 5 MB passes the multipart limit (→ `format` for non-image bytes), broken multipart → 400 `unreadable_request`, multipart max-file-size = `PhotoService.MAX_BYTES`.
- AC-3: RecipePhotoApiTest.uploadKeepsJpegAndPngTheNewOneLast (Content-Type + Cache-Control on full and thumbnail, absent size → full), unknownPhotoOrAnotherRecipesGives404PhotoNotFound (other recipe's id, unknown, `abc`, `-1`, `1.5`, also with `Accept: image/jpeg`), unknownSizeGives400FormatOnSize (`large`, empty, `FULL`, `Thumbnail`).
- AC-4: RecipePhotoApiTest.coverMovesThePhotoFirstAndDeleteMakesTheNextOneCoverNeitherTouchingTheRecipe ([a,b,c] → cover c [c,a,b] → cover b [b,c,a] → cover b again unchanged → add d → delete b [c,a,d] … → []; version still 0, editedAt unchanged, edit with version 0 still 200).
- AC-5: RecipePhotoApiTest.recipeCarriesItsPhotosCoverFirstAndTheListItsCover (`photos` [] / ordered, `coverPhotoId` id or literal `null`, follows the cover, PUT recipe returns photos), createdRecipeHasNoPhoto, deletingTheRecipeDeletesItsPhotos (rows gone, other recipe's kept); RecipePhotoQueryCountTest (Hibernate statistics: the list of 1 and of 12 recipes with photos run the same number of statements).
- AC-6: RecipePhotosMigrationTest (v4 base holding a recipe and a tag → migrate latest: recipe, version 3 and tag kept, `recipe_photo` empty, holds 6 MB bytes, cascade on recipe delete); every @SpringBootTest starts with `ddl-auto=validate` against V1..V5; ZoneBordersTest + LayerBordersTest green; `RecipeErrorCode.PHOTO_NOT_FOUND`; texts in messages.properties (MessagesTest green).
- Neighbour flows used in the running app: jar started on port 18081 with a fresh scratch H2 file (Flyway V1→V5 applied, no error in the log): POST recipe 201 → POST PNG photo 201 `{"photos":[{"id":1}]}` → text file 400 `format` → 7 MB file 400 `too_long` (not 413) → list shows `coverPhotoId: 1` → GET recipe `photos [{id:1}]`, version 0 → thumbnail 200 `image/jpeg` 320×240 with the Cache-Control → `size=big` 400 `format`; app stopped. Existing recipe list/read/create/edit/delete flows: RecipeApiTest, RecipeSearchApiTest, RecipeInvalidInputTest, RecipeUnexpectedErrorTest all green unchanged.
- UI probe: n/a — no UI touched

### Mend
- Tests: `mvn -f backend/pom.xml test -Dtest=RecipePhotoApiTest,RecipePhotoUploadLimitTest,MessagesTest,RecipeInvalidInputTest` → 48 run, 0 failures; then `mvn -f backend/pom.xml verify` → 231 run, 0 failures, BUILD SUCCESS.
- Reviewer's reproduction now passing: L2 — RecipePhotoApiTest.overFiveMegabytesIsTooLong (service path) and RecipePhotoUploadLimitTest.overTheLimitGives400TooLongOnFile (Tomcat multipart path, 5 MB+1 to 20 MB) both assert the same message "Le fichier envoyé ne doit pas dépasser 5 Mo."; nosniff — RecipePhotoApiTest.uploadKeepsJpegAndPngTheNewOneLast asserts `X-Content-Type-Options: nosniff` on full and thumbnail.
- The running app on port 8080 was not touched (it picks the change up only on restart).


## Debug
<!-- Only when /forge-debug ran. -->
- Repro:
- Root cause:
- Verify:

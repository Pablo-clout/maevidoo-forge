# Recipes API: HTTP contract

> Contract between the Spring API (`backend/`) and the Angular app (`frontend/`). Written with the recipes feature plan (2026-12-01); it changes with the code, in a task that touches both sides.

**HTTP contract of the recipes API.** The front end consumes it. No field is renamed or added without going through this document.

Base path: `/api/recipes`, JSON in UTF-8, field names in English camelCase. Dates are ISO-8601 strings in UTC (`2026-12-01T09:38:47Z`), with an optional fraction of a second, truncated to the millisecond. No CORS: the front end goes through the dev proxy (`/api` → `http://localhost:8080`, which keeps the browser's `Host`: `changeOrigin: false`).

- **Origin of a write** (recipes/T05): a `POST`, `PUT`, `PATCH` or `DELETE` on `/api/**` (every zone, photos and readings included) whose `Origin` header is not the origin it was sent to (scheme, host and port of `Host`; `Origin: null` included) → 403 `forbidden_origin`, nothing changed: a page of another site cannot write. A request without `Origin` (curl, an API client) and every read are not checked. The app itself is always the same origin (dev proxy, or served together).
- **Waiting.** The front end waits at most 30 s for an answer (a reading: its own timeout, § Reading a recipe from a photo); past it the request counts as unanswered, like the network, and « Réessayer » is offered.

- `quantity`: a plain JSON number, never in scientific notation nor with trailing zeros (`0.5`, not `5E-1` or `0.500`). The front end sends a number rounded to 3 decimals.
- `servings`, `version`: strict JSON integers, no conversion (`2.5` and `"4"` → 400).
- Lengths are counted in UTF-16 code units (`String.length()` in Java, `.length` in JS), after stripping the spaces around.
- Unknown fields in a request (`id`, `createdAt`, `version` in a POST…) are ignored, never a 400.
- `Location` is relative (`/api/recipes/42`). The front end opens the created recipe by the `id` in the body; it does not read `Location`.
- A non-numeric id in the path → 404, like an unknown id.
- Errors: `type` is `about:blank`. The front end relies on `status`, and on `code` only where a route says so (the reading of a photo). The dev proxy may answer 502/504 with plain text and no `code` (the API is down or did not answer in time): the front end reads it as that status of the route (for a reading, a failed reading).
- Lists are paged: `?page=` (from 0, default 0, at most 21 474 836) and `?size=` (1..100, default 20). A page past the end answers 200 with no `items`. A parameter out of range → 400 `invalid_input` with `out_of_range` on `page` or `size`; one that is not an integer (`abc`, `1.5`) → `format`. The front end asks for 20 at a time and shows "Voir plus de recettes" while `page + 1 < totalPages`.
- The list is filtered by `?q=` (words of the search, at most 100 characters: every word must be found in the title, an ingredient name or a tag, case and accents ignored, `%` and `_` searched as typed), `?category=` (a category code) and `?tag=`, repeated for several tags (the recipes carrying every one of them; compared after cleaning, see Limits; more than 10 → `list_too_long` on `tag`). A blank or absent filter filters nothing. `q` too long → `too_long`; an unknown category → `format`.
- `category` is one of `starter`, `main`, `side`, `dessert`, `breakfast`, `drink`, `other` (French labels in the front end's `fr.json` → `categories`). Required on create and edit. Recipes stored before it existed are `other`.
- `tags` may be absent or null in a request (no tag). The API stores each tag trimmed, inner spaces reduced to one, in lower case; two tags equal once cleaned are kept once, in their first place.
- `errors[].field`: `page`, `size`, `q`, `category` (list parameters), `title`, `servings`, `category`, `version`, `ingredients`, `steps` (list empty or too long), `tags` (list too long), `ingredients[i].name|quantity|unit`, `steps[i].text`, `tags[i]`, `Idempotency-Key` (the header of a creation, see below). `i` is the index in the array **sent**.

```ts
// Responses
type Category = 'starter' | 'main' | 'side' | 'dessert' | 'breakfast' | 'drink' | 'other';
type RecipeSummary = { id: number; title: string; servings: number; category: Category; tags: string[]; editedAt: string };
type TagSummary = { name: string; recipes: number };   // recipes = how many carry it
type Page<T> = { items: T[]; page: number; size: number; totalItems: number; totalPages: number };
type Ingredient    = { quantity: number | null; unit: string | null; name: string };
type Step          = { text: string };
type Recipe = {
  id: number; title: string; servings: number; category: Category;
  ingredients: Ingredient[];   // in the order sent
  steps: Step[];               // in the order sent
  tags: string[];              // cleaned, in the order sent
  version: number;             // optimistic lock, 0 at creation
  createdAt: string; editedAt: string;
};
// Request bodies
type RecipeInput = { title: string; servings: number; category: Category; ingredients: Ingredient[]; steps: Step[]; tags?: string[] | null };
type RecipeEdit  = RecipeInput & { version: number };
// ErrorBody (RFC 9457, Content-Type application/problem+json)
type ErrorBody = { type: string; title: string; status: number; detail?: string;
                code: string;   // recipe_not_found (404), stale_version (409), invalid_input (400), unreadable_request (400), internal_error (500),
                                // forbidden_origin (403, a write from another site),
                                // no_recipe_found (422), reading_failed (502), reading_unavailable (503) — § Reading a recipe from a photo
                errors?: { field: string; code: string; message: string }[] };   // 400 only; field = "title", "servings", "ingredients[2].name", "steps[0].text"
```

| Method | Path | Body | Success | Failures |
|--------|------|------|---------|----------|
| GET | `/api/recipes?page=&size=&q=&category=&tag=` | none | 200 `Page<RecipeSummary>` (sorted by title, case and accents ignored, then by id) | 400 `ErrorBody` |
| GET | `/api/recipes/tags?page=&size=&q=` | none | 200 `Page<TagSummary>` (the tags in use holding `q`, case and accents ignored — all of them without `q` — the most used first, then by name) | 400 `ErrorBody` |
| GET | `/api/recipes/{id}` | none | 200 `Recipe` | 404 `ErrorBody` |
| POST | `/api/recipes` | `RecipeInput`; header `Idempotency-Key` (optional, a UUID) | 201 `Recipe`, `Location` | 400, 403 `ErrorBody` |
| PUT | `/api/recipes/{id}` | `RecipeEdit` | 200 `Recipe` | 400, 404, 409 `ErrorBody` |
| DELETE | `/api/recipes/{id}` | none | 204 | 404 `ErrorBody` |

**Limits** (the same on both sides): title 1..120 characters; servings integer 1..100; 1..100 ingredients; name 1..120; quantity > 0, ≤ 1 000 000, at most 3 decimals, or null; unit 0..20 (empty → null); 1..100 steps; step text 1..2 000; 0..10 tags (counted as sent, before duplicates merge; the front end merges first), each 1..30 characters after cleaning, without a comma (the form's separator) — an empty one → `required`, a comma → `format`; a tag folded for the search (lower case, accents dropped: `recipe_tag.fold_key`, 60 characters) longer than 60 → `too_long` on `tags[i]` (30 hangul syllables fold to 90 letters; never a 500). An ingredient name or unit holding a control character other than tab, carriage return and line feed (U+001C–U+001F, vertical tab and form feed are refused too), or a lone half of a surrogate pair → `format` (the nutrition zone refuses such a name too, so a recipe stored is always composable).

**Creation key** (recipes/T05). `POST /api/recipes` may carry `Idempotency-Key: <UUID>` (8-4-4-4-12 hexadecimal digits, any case; anything else → 400 `invalid_input`, `format` on `Idempotency-Key`). The client draws one key per recipe it creates and sends the same key again when it does not know whether the first send arrived (no answer, 5xx). A key already seen answers 201 with the recipe it created, as it is now (`Location` of that recipe), and creates nothing, whatever the body; a refused creation (400) leaves the key unused. Two sends with the same new key at once: one recipe, both answer it. Without the header, every POST creates a recipe (as before). Keys are stored with the recipe (`recipe.creation_key`, unique), without expiry for now. The front end keeps the key while the outcome of a creation is unknown and the same input is saved again; another input, a refusal, a success or a new form draws a new one.

Each field error carries a stable `code`: `required`, `too_long`, `out_of_range`, `too_many_decimals`, `list_empty`, `list_too_long`, `format`, `conflict`. `message`, `title` and `detail` come from `messages.properties` (French, the application's language: "Le titre est obligatoire."); no human-readable text is hardcoded in the Java code. The front end shows its own texts, chosen from `code` (of the error and of each field), and never shows `message`, `title` or `detail`: those serve the logs and other clients.

**Java packages:** the application class is `app.maevidoo.MaevidooApplication`; every other class is in `app.maevidoo.common` (shared: error format, clock, configuration) or `app.maevidoo.recipes` (zone), each split into layers: `api` (records of this contract, shared enums), `business` (rules, use cases, error codes; no web types), `data` (entities, repositories) and `service` (REST controllers, error handler, wiring). `ZoneBordersTest` and `LayerBordersTest` live in `backend/src/test/java/app/maevidoo/` and hold these borders. No other package. Migrations: `backend/src/main/resources/db/migration/V<n>__<zone>_<what>.sql`; a migration that must compute values in Java (backfill) is a `JavaMigration` bean in the zone's `data.migration` package that states its version (`RecipeTitleSortKeyMigration`, version 2).

**Search:** the database filters on `recipe.search_text` (`SearchText`: the title, the tags and the ingredient names, each folded like the sort key, one per line), written on every save; `RecipeSpecifications` builds the filter. Tags live in `recipe_tag` (`recipe_id`, `position`, `name`, `fold_key`), loaded in batches for a page of the list. The tag fields of the front end (form and list filter) are chips with suggestions: they ask for the 8 most used tags holding what is typed (`TAG_SUGGESTIONS`). `recipe_tag.fold_key` holds each tag folded like the search, for these suggestions. Migration 3 (`RecipeCategoryTagsSearchMigration`) added the category, the tags and the search text.

**Sort order of the list:** the database sorts on `recipe.title_sort_key`, the title in lower case without accents and with `œ`/`æ` spelled out (`TitleSortKey`), written with the title on every save; ties go by `id`. Shared paging rules (defaults, limits, parameter names): `app.maevidoo.common.business.PageQuery`; response shape: `app.maevidoo.common.api.PageResult`.

## Photos of a recipe

> Added with the plan of photos/T01–T02 (2026-12-04). Same conventions as above (errors as `ErrorBody`, the front end relies on `status` and `code` only).

A recipe has 0 to 10 photos, in an order the cook chooses: **the first one is the cover** (shown at the top of the card and in the list). Photos are saved one at a time, at once, on the card: they are not part of `RecipeInput`/`RecipeEdit`, and adding, deleting or moving one changes neither `version` nor `editedAt` of the recipe (a form open elsewhere is not made stale by a photo). Deleting a recipe deletes its photos.

```ts
type PhotoRef = { id: number };                     // ids are never reused; a photo's content never changes
type PhotoList = { photos: PhotoRef[] };            // the recipe's photos, cover first
// Recipe gains:        photos: PhotoRef[]          // cover first; [] when none
// RecipeSummary gains: coverPhotoId: number | null // the first photo, null when none
type PhotoSize = 'full' | 'thumbnail';
```

| Method | Path | Body | Success | Failures |
|--------|------|------|---------|----------|
| POST | `/api/recipes/{id}/photos` | `multipart/form-data`, one part `file` | 201 `PhotoList` (the new photo last; it is the cover when it is the first) | 400, 404 `ErrorBody` |
| GET | `/api/recipes/{id}/photos/{photoId}?size=full\|thumbnail` | none | 200 the image bytes (`image/jpeg` or `image/png`), `Cache-Control: private, max-age=31536000, immutable` | 400, 404 `ErrorBody` |
| PUT | `/api/recipes/{id}/photos/{photoId}/cover` | none | 200 `PhotoList` (that photo first, the others in their order) | 404 `ErrorBody` |
| DELETE | `/api/recipes/{id}/photos/{photoId}` | none | 200 `PhotoList` (the next one becomes the cover) | 404 `ErrorBody` |

**Limits.** `file`: a JPEG or PNG image, recognised by its content (not by its name or declared type), that the server can decode; at most 5 MB (5 242 880 bytes). Codes on `errors[].field` `file`: `required` (no part, or empty), `format` (not a JPEG/PNG, or undecodable), `too_long` (over 5 MB, the multipart limit included); on `photos`: `list_too_long` (already 10 photos). `size` other than `full`/`thumbnail` → 400 `invalid_input`, `format` on `size`; absent → `full`.

**Stored.** `full` is the image as sent (the front end sends a JPEG of at most 1600 px on its longest side, see below), `thumbnail` a JPEG made by the server at upload, at most 320 px on its longest side, proportions kept. Both live in the database (`recipe_photo`), so a backup of the database keeps the photos with the recipes.

**Not found.** An unknown recipe → 404 `recipe_not_found`; a photo id unknown or belonging to another recipe → 404 `photo_not_found`. A non-numeric id in the path → 404, like an unknown id.

**Front end.** Before sending, the app redraws the chosen picture (camera or gallery) as a JPEG of at most 1600 px on its longest side (quality 0.85, orientation of the camera applied): a phone photo of 4 to 12 MB becomes a few hundred kB.

## Reading a recipe from a photo

> Added with the plan of import-photo/T01–T02 (2026-12-06); readers Ollama and Claude by import-photo/T03. Same conventions as above (errors as `ErrorBody`, the front end relies on `status` and `code` only).

The cook takes (or picks) a photo of a recipe — a printed cookbook page or a handwritten sheet. The API has it read by a vision model — **Ollama** on the cook's own computer by default, or **Claude** (Anthropic API) when the cook asks for it — and answers a **draft**: the front end opens the "new recipe" form filled with it, the cook corrects it and saves it with `POST /api/recipes` as usual. **Nothing is stored** by this route: neither a recipe nor the photo.

```ts
type RecipeReading = {
  title: string | null;          // null when not read
  servings: number | null;       // integer 1..100, null when not read
  category: Category | null;     // null when not read
  ingredients: Ingredient[];     // { quantity: number | null; unit: string | null; name: string }, in the order read; [] when none
  steps: Step[];                 // { text: string }, in the order read; [] when none
  tags: string[];                // cleaned as stored tags; [] when none
};
```

| Method | Path | Body | Success | Failures |
|--------|------|------|---------|----------|
| POST | `/api/recipes/readings?reader=ollama\|claude` | `multipart/form-data`, one part `file` | 200 `RecipeReading` | 400, 422, 502, 503 `ErrorBody` |

**Reader** (`?reader=`, optional): `ollama` (the default when absent) or `claude`. Any other value (case included, empty included) → 400 `invalid_input` with `format` on `errors[].field` `reader`, checked before the file. The front end always reads with Ollama first and sends `reader=claude` only after the cook accepted it (the photo then leaves for Anthropic).

**Failures.**
- 400 `invalid_input`, on `errors[].field` `file`: `required` (no part, or empty), `format` (not a JPEG/PNG recognised by its content, or undecodable), `too_long` (over 5 MB, the multipart limit included) — the same rules and texts as a photo of a recipe (§ Photos of a recipe).
- 422 `no_recipe_found`: the photo was read, but neither a title, an ingredient nor a step was found on it.
- 502 `reading_failed`: the reader failed, refused the photo, answered something unusable, or took longer than its timeout. With Ollama also: the computer is unreachable or refuses the connection, or Ollama answered a status other than 2xx (404 when the model was not pulled).
- 503 `reading_unavailable`: the reader asked for is not configured on the server (Ollama: empty or invalid url; Claude: no API key); the rest of the API works. The file is still checked first (a missing file is a 400).

**Limits of the draft.** Every value of a `RecipeReading` is within § Limits, so the form never opens with a value the API would refuse without the cook having typed it. The server does not refuse what was read, it brings it within the limits: control characters (but tab, carriage return and line feed) and lone surrogate halves dropped from every text; texts trimmed and cut to their maximum length (title 120, name 120, unit 20, step 2 000; never in the middle of a surrogate pair); lists cut to their maximum (100 ingredients, 100 steps, 10 tags) after blank lines are dropped; an ingredient without a name dropped; an empty unit → `null`; a quantity ≤ 0 or > 1 000 000 → `null`, more than 3 decimals → rounded half up (`null` when that gives 0); servings outside 1..100 or not whole → `null`; an unknown category → `null`; a tag holding commas split into several, each cleaned as stored tags (and cut to 30 characters, then shortened until its folded form fits 60), duplicates merged before the list is cut to 10. Texts stay in the language of the photo (no translation). What the photo does not say is `null` or `[]`: a draft may lack a title, servings, a category, ingredients or steps, which the form then asks for (save rules unchanged).

**Duration.** A reading takes 5 to 30 s with Claude, often more with a local model; at most the timeout of the reader (Ollama 120 s, Claude 90 s by default; no retry on top of it). A computer that does not answer the connection (asleep, off) fails within the connect timeout (5 s), so Claude can be offered at once.

**Cancel.** The reading runs off the request thread. When the client closes its connection (« Annuler », leaving the screen, closing the tab), the server sees it within about a second (`ReadingRunner` probes the connection without writing to it) and stops the reading: its connection to Ollama is closed, and Ollama stops generating, so the next photo does not wait behind it; a reading by Claude is stopped the same way (its connection to Anthropic is closed; what was already generated may still be billed).

**Configuration** (server side only; `application.properties`):

| Property | Default | Meaning |
|----------|---------|---------|
| `maevidoo.reading.ollama.url` | `http://localhost:11434` | Where Ollama listens (`/api/chat` is added; a trailing `/` is ignored). Another computer: `MAEVIDOO_READING_OLLAMA_URL=http://<its address>:11434` in the environment. Empty, or not an `http(s)` address → 503 `reading_unavailable` for `reader=ollama`. |
| `maevidoo.reading.ollama.model` | `qwen3-vl:32b` | The vision model Ollama serves; it must have been pulled (`ollama pull`), else 502 `reading_failed`. |
| `maevidoo.reading.ollama.timeout` | `120s` | The longest a reading by Ollama may take, the whole answer included; over it → 502 `reading_failed`. |
| `maevidoo.reading.ollama.connect-timeout` | `5s` | The longest the connection to Ollama may take; over it (computer asleep or off) → 502 `reading_failed`. |
| `maevidoo.reading.ollama.keep-alive` | `30m` | Sent as `keep_alive`: how long Ollama keeps the model loaded after a reading, so the next photo does not wait for it to load. |
| `maevidoo.reading.ollama.context-length` | `8192` | Sent as `options.num_ctx`: the context window, room for the image, the instructions and a long recipe. |
| `maevidoo.reading.api-key` | `${ANTHROPIC_API_KEY:}` | The Anthropic API key, read from the environment variable `ANTHROPIC_API_KEY`; never written in the repository. Empty → 503 `reading_unavailable`. |
| `maevidoo.reading.model` | `claude-opus-5-5` | The Claude model that reads. |
| `maevidoo.reading.timeout` | `90s` | The longest a reading by Claude may take; over it → 502 `reading_failed`. |

Every setting but the urls and the key is checked at start: a missing or wrong one (blank model, a timeout of 0, …) stops the application with the name of the setting.

Both readers send the same instructions and the same JSON schema of the answer (one source, `RecipeReadingPrompt`) and read the answer the same way. **Ollama**: `POST {url}/api/chat` with `{"model", "messages": [system: the instructions, user: the request + "images": [the photo in base64]], "stream": false, "think": false, "keep_alive": "30m", "format": <the JSON schema>, "options": {"temperature": 0, "num_ctx": 8192}}`; `message.content` of the answer is the JSON read (JDK HTTP client, no Ollama library). **Claude**: the photo is sent to Anthropic (base64, never stored by the API) with the schema (structured output), effort `low` (copying a page needs little thinking) and the server-side refusal fallbacks (beta `server-side-fallback-2026-07-01`); each reading costs a few cents on the key's account. Neither the key, the image nor the text read is ever logged: a failure logs only its kind (HTTP status, `stop_reason`, exception class). Java: `RecipeReadingController` (`?reader=` → `ReaderChoice`) → `RecipeReadingService` (checks, `RecipeReaders`, `RecipeReadingCleaner`) → `RecipeReader` (business interface), implemented by `OllamaRecipeReader` and `ClaudeRecipeReader` (`recipes.service`, the official `com.anthropic:anthropic-java` client); replacing a reader changes neither the route nor the front end.

**Front end.** « Importer depuis une photo » sits at the top of the "new recipe" form (`/recipes/new`) and in the bar of the list, beside « Nouvelle recette »; both open the phone's own picker (`accept="image/*"`, no `capture`: camera or gallery). From the list, the picture chosen is kept and the "new recipe" screen reads it as it opens. When the form already holds a typing, the app asks first to replace it (« Remplacer » / « Garder ma saisie »), before the picker, so no reading is paid for nothing. The picture is redrawn as for a photo of a recipe (JPEG, at most 1600 px, see § Photos of a recipe) and sent as the part `file`, always with `reader=ollama` first; a picture the browser cannot decode, that is not an image, or still over 5 MB is refused before sending. While reading, the screen says so (announced to screen readers), the action is busy, the form cannot be changed, and « Annuler » stops the wait (the server then stops the reading, see **Cancel**); the app waits at most the reader's server timeout and 30 s: 150 s for Ollama, 120 s for Claude. Once read, the form is filled: what was not read is what an empty form holds — no title, 4 servings, the category « Plat », one empty ingredient or step row — and quantities show with a decimal comma; a message asks to check the recipe before saving, the focus goes to the title, and the form counts as modified (leaving asks). Nothing is saved until « Enregistrer », with the usual rules. Each failure has its own text and leaves the form as it was: 400 on `file` → the same text as a picture refused before sending (`format`, `too_long`; `required` as unreadable); 422 `no_recipe_found` → « Aucune recette lue sur cette photo »; 503 `reading_unavailable` → « L'import par photo n'est pas configuré » (the action stays shown); 502, no answer, the wait passed or any other status → « La lecture a échoué, réessayez ». **Claude after Ollama**: when the reading by Ollama fails with 422, 502, 503, no answer, the wait passed or any other status but a refusal of the picture (400 on `file`, 413), the alert also asks « Lire avec Claude à la place ? » and says the photo will be sent to Anthropic, with « Lire avec Claude » / « Non ». « Lire avec Claude » sends the same picture (as already redrawn) with `reader=claude`: same wait, same « Annuler », same outcome as a first reading; a failure of Claude shows its usual text and asks nothing more. « Non » sends nothing: the question goes, the failure text stays, the form is as it was; the focus goes back to the import action after either answer.

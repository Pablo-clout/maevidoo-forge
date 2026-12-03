# Recipes API: HTTP contract

> Contract between the Spring API (`backend/`) and the Angular app (`frontend/`). Written with the recipes feature plan (2026-12-01); it changes with the code, in a task that touches both sides.

**HTTP contract of the recipes API.** The front end consumes it. No field is renamed or added without going through this document.

Base path: `/api/recipes`, JSON in UTF-8, field names in English camelCase. Dates are ISO-8601 strings in UTC (`2026-12-01T09:38:47Z`), with an optional fraction of a second, truncated to the millisecond. No CORS: the front end goes through the dev proxy (`/api` → `http://localhost:8080`).

- `quantity`: a plain JSON number, never in scientific notation nor with trailing zeros (`0.5`, not `5E-1` or `0.500`). The front end sends a number rounded to 3 decimals.
- `servings`, `version`: strict JSON integers, no conversion (`2.5` and `"4"` → 400).
- Lengths are counted in UTF-16 code units (`String.length()` in Java, `.length` in JS), after stripping the spaces around.
- Unknown fields in a request (`id`, `createdAt`, `version` in a POST…) are ignored, never a 400.
- `Location` is relative (`/api/recipes/42`). The front end opens the created recipe by the `id` in the body; it does not read `Location`.
- A non-numeric id in the path → 404, like an unknown id.
- Errors: `type` is `about:blank`. The front end relies only on `status` (the dev proxy may answer 502/504 with plain text).
- Lists are paged: `?page=` (from 0, default 0, at most 21 474 836) and `?size=` (1..100, default 20). A page past the end answers 200 with no `items`. A parameter out of range → 400 `invalid_input` with `out_of_range` on `page` or `size`; one that is not an integer (`abc`, `1.5`) → `format`. The front end asks for 20 at a time and shows "Voir plus de recettes" while `page + 1 < totalPages`.
- `errors[].field`: `page`, `size` (list parameters), `title`, `servings`, `version`, `ingredients`, `steps` (list empty or too long), `ingredients[i].name|quantity|unit`, `steps[i].text`. `i` is the index in the array **sent**.

```ts
// Responses
type RecipeSummary = { id: number; title: string; servings: number; editedAt: string };
type Page<T> = { items: T[]; page: number; size: number; totalItems: number; totalPages: number };
type Ingredient    = { quantity: number | null; unit: string | null; name: string };
type Step          = { text: string };
type Recipe = {
  id: number; title: string; servings: number;
  ingredients: Ingredient[];   // in the order sent
  steps: Step[];               // in the order sent
  version: number;             // optimistic lock, 0 at creation
  createdAt: string; editedAt: string;
};
// Request bodies
type RecipeInput = { title: string; servings: number; ingredients: Ingredient[]; steps: Step[] };
type RecipeEdit  = RecipeInput & { version: number };
// ErrorBody (RFC 9457, Content-Type application/problem+json)
type ErrorBody = { type: string; title: string; status: number; detail?: string;
                code: string;   // recipe_not_found (404), stale_version (409), invalid_input (400), unreadable_request (400), internal_error (500)
                errors?: { field: string; code: string; message: string }[] };   // 400 only; field = "title", "servings", "ingredients[2].name", "steps[0].text"
```

| Method | Path | Body | Success | Failures |
|--------|------|------|---------|----------|
| GET | `/api/recipes?page=&size=` | none | 200 `Page<RecipeSummary>` (sorted by title, case and accents ignored, then by id) | 400 `ErrorBody` |
| GET | `/api/recipes/{id}` | none | 200 `Recipe` | 404 `ErrorBody` |
| POST | `/api/recipes` | `RecipeInput` | 201 `Recipe`, `Location` | 400 `ErrorBody` |
| PUT | `/api/recipes/{id}` | `RecipeEdit` | 200 `Recipe` | 400, 404, 409 `ErrorBody` |
| DELETE | `/api/recipes/{id}` | none | 204 | 404 `ErrorBody` |

**Limits** (the same on both sides): title 1..120 characters; servings integer 1..100; 1..100 ingredients; name 1..120; quantity > 0, ≤ 1 000 000, at most 3 decimals, or null; unit 0..20 (empty → null); 1..100 steps; step text 1..2 000.

Each field error carries a stable `code`: `required`, `too_long`, `out_of_range`, `too_many_decimals`, `list_empty`, `list_too_long`, `format`, `conflict`. `message`, `title` and `detail` come from `messages.properties` (French, the application's language: "Le titre est obligatoire."); no human-readable text is hardcoded in the Java code. The front end shows its own texts, chosen from `code` (of the error and of each field), and never shows `message`, `title` or `detail`: those serve the logs and other clients.

**Java packages:** the application class is `app.maevidoo.MaevidooApplication`; every other class is in `app.maevidoo.common` (shared: error format, clock, configuration) or `app.maevidoo.recipes` (zone), each split into layers: `api` (records of this contract, shared enums), `business` (rules, use cases, error codes; no web types), `data` (entities, repositories) and `service` (REST controllers, error handler, wiring). `ZoneBordersTest` and `LayerBordersTest` live in `backend/src/test/java/app/maevidoo/` and hold these borders. No other package. Migrations: `backend/src/main/resources/db/migration/V<n>__<zone>_<what>.sql`; a migration that must compute values in Java (backfill) is a `JavaMigration` bean in the zone's `data.migration` package that states its version (`RecipeTitleSortKeyMigration`, version 2).

**Sort order of the list:** the database sorts on `recipe.title_sort_key`, the title in lower case without accents and with `œ`/`æ` spelled out (`TitleSortKey`), written with the title on every save; ties go by `id`. Shared paging rules (defaults, limits, parameter names): `app.maevidoo.common.business.PageQuery`; response shape: `app.maevidoo.common.api.PageResult`.

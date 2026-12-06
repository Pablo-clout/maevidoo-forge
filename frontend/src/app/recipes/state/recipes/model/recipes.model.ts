// Models of the recipes domain — what facades and views see. Pure types: no Angular, no library.
// Same field names as the API contract (T01 § Shared shapes), but separate from the DTOs of data/.

/** The fixed category of a recipe — the same codes as the API's `category`. */
export const RecipeCategory = {
  Starter: 'starter',
  Main: 'main',
  Side: 'side',
  Dessert: 'dessert',
  Breakfast: 'breakfast',
  Drink: 'drink',
  Other: 'other',
} as const;
export type RecipeCategory = (typeof RecipeCategory)[keyof typeof RecipeCategory];

/** The categories in the order they are offered (form, filters). */
export const RECIPE_CATEGORIES: readonly RecipeCategory[] = Object.values(RecipeCategory);

/** Whether a text (an address, an API answer) is a known category code. */
export function isRecipeCategory(code: string | null | undefined): code is RecipeCategory {
  return (RECIPE_CATEGORIES as readonly string[]).includes(code ?? '');
}

/** Category of a new recipe. */
export const DEFAULT_CATEGORY: RecipeCategory = RecipeCategory.Main;

/** One line of the recipe list. */
export interface RecipeSummary {
  readonly id: number;
  readonly title: string;
  readonly servings: number;
  readonly category: RecipeCategory;
  readonly tags: readonly string[];
  readonly editedAt: string;
  /** The recipe's first photo (its cover), shown as a thumbnail in the list; null when it has none. */
  readonly coverPhotoId: number | null;
}

/**
 * What the list is filtered on: the words of the search (title, ingredients, tags; case and accents
 * ignored), a category and a tag. Empty text and null filter nothing.
 */
export interface RecipeFilter {
  readonly query: string;
  readonly category: RecipeCategory | null;
  /** The list keeps the recipes that carry every one of them. */
  readonly tags: readonly string[];
}

export const NO_FILTER: RecipeFilter = { query: '', category: null, tags: [] };

/** Whether two filters ask for the same list. */
export function sameFilter(a: RecipeFilter, b: RecipeFilter): boolean {
  return (
    a.query.trim() === b.query.trim() &&
    a.category === b.category &&
    a.tags.length === b.tags.length &&
    a.tags.every((t, i) => t === b.tags[i])
  );
}

/** Whether a filter narrows the list. */
export function isFiltered(filter: RecipeFilter): boolean {
  return filter.query.trim() !== '' || filter.category !== null || filter.tags.length > 0;
}

/** A tag in use, with the number of recipes that carry it. */
export interface TagSummary {
  readonly name: string;
  readonly recipes: number;
}

/** Tag suggestions shown under a tag field (the most used first). */
export const TAG_SUGGESTIONS = 8;

/** One page of the recipe list, as the API sends it. */
export interface RecipePage {
  readonly items: readonly RecipeSummary[];
  /** Number of this page, from 0. */
  readonly page: number;
  /** Whether a page follows this one. */
  readonly hasMore: boolean;
}

/** Recipes asked for per page of the list (the API accepts 1 to 100). */
export const LIST_PAGE_SIZE = 20;

/** An ingredient: `name` is required; `quantity` and `unit` may be absent (null). */
export interface Ingredient {
  readonly quantity: number | null;
  readonly unit: string | null;
  readonly name: string;
}

export interface Step {
  readonly text: string;
}

/** A whole recipe, as read. `version` is the optimistic lock sent back with a change. */
export interface Recipe {
  readonly id: number;
  readonly title: string;
  readonly servings: number;
  readonly category: RecipeCategory;
  readonly ingredients: readonly Ingredient[];
  readonly steps: readonly Step[];
  readonly tags: readonly string[];
  /** The recipe's photos, cover first; empty when none. Saved one at a time, apart from the form. */
  readonly photos: readonly PhotoRef[];
  readonly version: number;
  readonly createdAt: string;
  readonly editedAt: string;
}

/** One photo of a recipe. Its id is never reused and its content never changes. */
export interface PhotoRef {
  readonly id: number;
}

/** The two sizes the API serves a photo in: as sent (≤ 1600 px) or its thumbnail (≤ 320 px). */
export type PhotoSize = 'full' | 'thumbnail';

/**
 * The address of a photo's image, to put straight in an `<img src>`:
 * `/api/recipes/{id}/photos/{photoId}?size=full|thumbnail`.
 */
export function photoAddress(recipeId: number, photoId: number, size: PhotoSize): string {
  return `/api/recipes/${recipeId}/photos/${photoId}?size=${size}`;
}

/** Limits shared with the API (T01 § Shared shapes) — lengths in UTF-16 units, after trimming. */
export const LIMITS = {
  title: 120,
  servingsMin: 1,
  servingsMax: 100,
  linesMax: 100,
  name: 120,
  unit: 20,
  quantityMax: 1_000_000,
  quantityDecimals: 3,
  step: 2000,
  tag: 30,
  tagsMax: 10,
  /** Photos of a recipe at most (the first one is the cover). */
  photosMax: 10,
  /** Longest side, in px, of a photo as the app sends it (redrawn as a JPEG). */
  photoSide: 1600,
  /** JPEG quality of the redrawn photo. */
  photoQuality: 0.85,
  /** Heaviest photo the API accepts, in bytes (5 MB). */
  photoBytes: 5_242_880,
  /** Longest search the API accepts. */
  query: 100,
  /** Examples shown in a "format" error message. */
  servingsExample: 4,
  quantityExample: 0.5,
} as const;

/** Stable codes of a field error — the same as the API's `errors[].code`. */
export const FieldErrorCode = {
  Required: 'required',
  TooLong: 'too_long',
  OutOfRange: 'out_of_range',
  TooManyDecimals: 'too_many_decimals',
  ListEmpty: 'list_empty',
  ListTooLong: 'list_too_long',
  Format: 'format',
  Conflict: 'conflict',
} as const;
export type FieldErrorCode = (typeof FieldErrorCode)[keyof typeof FieldErrorCode];

/** Whether a code read from the API is a known field error code. */
export function isFieldErrorCode(code: string): code is FieldErrorCode {
  return (Object.values(FieldErrorCode) as string[]).includes(code);
}

/** Stable codes of a failed request — the same as the API's `code`. */
export const ApiErrorCode = {
  RecipeNotFound: 'recipe_not_found',
  PhotoNotFound: 'photo_not_found',
  StaleVersion: 'stale_version',
  InvalidInput: 'invalid_input',
  UnreadableRequest: 'unreadable_request',
  InternalError: 'internal_error',
} as const;
export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

/** Servings of a new recipe. */
export const DEFAULT_SERVINGS = 4;

/** Which change of the photos was asked last: add one, make one the cover, delete one. */
export type PhotoChange = 'add' | 'cover' | 'remove';

/**
 * Why a photo change failed, each with its own message: the picture could not be read, is not a
 * JPEG/PNG, is too heavy, the recipe has 10 photos already, the photo or the recipe is gone, the
 * server could not be reached, or it failed.
 */
export type PhotoFailure = 'unreadable' | 'format' | 'tooLarge' | 'full' | 'photoMissing' | 'recipeMissing' | 'network' | 'server';

/**
 * Whether a failed save may have created the recipe all the same: no answer (network, timeout) or a
 * server error (an answer the app could not read included). A 4xx answer is a refusal: nothing was created.
 */
export function saveOutcomeUnknown(error: { readonly status: number }): boolean {
  return error.status === 0 || error.status >= 500;
}

/** Field and codes of a refused photo — the API's `errors[]`, plus `unreadable` (refused by the app before sending). */
export const PhotoErrorField = { File: 'file', Photos: 'photos' } as const;
export const PHOTO_UNREADABLE = 'unreadable';

/** What an error of a photo change (as the repository reports it) means for the person. */
export function photoFailureOf(error: { readonly status: number; readonly code: string | null; readonly fields: readonly { field: string; code: string }[] }): PhotoFailure {
  const code = (field: string) => error.fields.find((f) => f.field === field)?.code;
  const file = code(PhotoErrorField.File);
  if (file === PHOTO_UNREADABLE) return 'unreadable';
  if (file === FieldErrorCode.TooLong) return 'tooLarge';
  if (file !== undefined) return 'format';
  if (code(PhotoErrorField.Photos) === FieldErrorCode.ListTooLong) return 'full';
  // a front proxy's own refusal of a body too large for it (no JSON code)
  if (error.status === 413) return 'tooLarge';
  if (error.status === 404) return error.code === ApiErrorCode.RecipeNotFound ? 'recipeMissing' : 'photoMissing';
  // no readable answer: the network, or the dev proxy's 502/503/504 in plain text
  if (error.status === 0 || (error.code === null && error.status >= 502 && error.status <= 504)) return 'network';
  return 'server';
}

/**
 * A recipe read on a photo (a cookbook page, a handwritten sheet): a draft, never stored. Every
 * value is within LIMITS; what the photo does not say is null or [] (docs/api-recipes.md § Reading
 * a recipe from a photo). An unknown category reads as null.
 */
export interface RecipeReading {
  readonly title: string | null;
  readonly servings: number | null;
  readonly category: RecipeCategory | null;
  readonly ingredients: readonly Ingredient[];
  readonly steps: readonly Step[];
  readonly tags: readonly string[];
}

/**
 * Who reads a photo (`?reader=` of the API): Ollama on the cook's computer, always first; Claude
 * (Anthropic), only when the cook accepts it after Ollama failed.
 */
export const ReadingReader = {
  Ollama: 'ollama',
  Claude: 'claude',
} as const;
export type ReadingReader = (typeof ReadingReader)[keyof typeof ReadingReader];

/**
 * The longest the app waits for a reading, per reader: the server's timeout for that reader (120 s
 * for Ollama, 90 s for Claude) and a margin of 30 s.
 */
export const READING_TIMEOUT_MS: Readonly<Record<ReadingReader, number>> = {
  ollama: 150_000,
  claude: 120_000,
};

/**
 * The longest the app waits for any other request of the recipes API: past it, the request fails as
 * unanswered (status 0, like the network), so the screen offers « Retry » rather than staying busy.
 */
export const REQUEST_TIMEOUT_MS = 30_000;

/** Codes of a failed reading — the API's `code` of a 422 and a 503. */
export const ReadingErrorCode = {
  NoRecipeFound: 'no_recipe_found',
  ReadingUnavailable: 'reading_unavailable',
} as const;

/**
 * Why reading a photo failed, each with its own message: the picture could not be decoded, is not
 * an image, is too heavy (refused before sending, or by the API's 400 on `file`); no recipe was found
 * on it (422); reading is not configured on the server (503); anything else (502, network, timeout).
 */
export type ReadingFailure = 'unreadable' | 'format' | 'tooLarge' | 'noRecipe' | 'unavailable' | 'failed';

/** What an error of a reading (as the repository reports it) means for the person. */
export function readingFailureOf(error: { readonly status: number; readonly code: string | null; readonly fields: readonly { field: string; code: string }[] }): ReadingFailure {
  const file = error.fields.find((f) => f.field === PhotoErrorField.File)?.code;
  if (error.status === 400 && file !== undefined) {
    if (file === FieldErrorCode.TooLong) return 'tooLarge';
    if (file === FieldErrorCode.Format) return 'format';
    // `required` (an empty part) or `unreadable`: the picture could not be read
    return 'unreadable';
  }
  // a front proxy's own refusal of a body too large for it (no JSON code)
  if (error.status === 413) return 'tooLarge';
  if (error.status === 422 && error.code === ReadingErrorCode.NoRecipeFound) return 'noRecipe';
  if (error.status === 503 && error.code === ReadingErrorCode.ReadingUnavailable) return 'unavailable';
  return 'failed';
}

/**
 * Whether a reading that failed this way may be tried again with Claude: the photo itself was fine but
 * Ollama could not read a recipe on it (422), is not configured or not reachable (503, 502, network,
 * timeout). A picture refused (400 on `file`, too large) would fail the same way with Claude.
 */
export function claudeMayRead(failure: ReadingFailure): boolean {
  return failure === 'noRecipe' || failure === 'unavailable' || failure === 'failed';
}

/** The size of a picture fitted within `max` px on its longest side (never enlarged), in whole pixels. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** What is sent to create a recipe (already trimmed, empty lines removed, checked). */
export interface RecipeInput {
  readonly title: string;
  readonly servings: number;
  readonly category: RecipeCategory;
  readonly ingredients: readonly Ingredient[];
  readonly steps: readonly Step[];
  /** Cleaned: trimmed, inner spaces reduced, lower case, no duplicate. */
  readonly tags: readonly string[];
}

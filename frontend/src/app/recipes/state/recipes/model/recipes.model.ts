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
  readonly version: number;
  readonly createdAt: string;
  readonly editedAt: string;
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
  StaleVersion: 'stale_version',
  InvalidInput: 'invalid_input',
  UnreadableRequest: 'unreadable_request',
  InternalError: 'internal_error',
} as const;
export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

/** Servings of a new recipe. */
export const DEFAULT_SERVINGS = 4;

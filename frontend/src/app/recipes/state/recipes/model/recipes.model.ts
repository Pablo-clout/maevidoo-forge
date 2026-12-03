// Models of the recipes domain — what facades and views see. Pure types: no Angular, no library.
// Same field names as the API contract (T01 § Shared shapes), but separate from the DTOs of data/.

/** One line of the recipe list. */
export interface RecipeSummary {
  readonly id: number;
  readonly title: string;
  readonly servings: number;
  readonly editedAt: string;
}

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
  readonly ingredients: readonly Ingredient[];
  readonly steps: readonly Step[];
  readonly version: number;
  readonly createdAt: string;
  readonly editedAt: string;
}

/** What is sent to create a recipe (already trimmed, empty lines removed, checked). */
export interface RecipeInput {
  readonly title: string;
  readonly servings: number;
  readonly ingredients: readonly Ingredient[];
  readonly steps: readonly Step[];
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

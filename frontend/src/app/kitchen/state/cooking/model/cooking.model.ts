// Models of the cooking domain — what the kitchen mode reads of a recipe. Pure types: no Angular, no
// library. Same field names as the API contract (docs/api-recipes.md), separate from the DTOs of data/.

/** An ingredient: `name` is required; `quantity` and `unit` may be absent (null). */
export interface Ingredient {
  readonly quantity: number | null;
  readonly unit: string | null;
  readonly name: string;
}

export interface Step {
  readonly text: string;
}

/** The recipe being cooked, as read once when the kitchen mode opens; it is never changed from here. */
export interface CookingRecipe {
  readonly id: number;
  readonly title: string;
  readonly servings: number;
  readonly ingredients: readonly Ingredient[];
  readonly steps: readonly Step[];
}

/** Servings the person may cook for (the API's limits for a recipe). */
export const SERVINGS_LIMITS = { min: 1, max: 100 } as const;

/** Decimals a scaled quantity keeps at most (the API's limit for a quantity). */
export const QUANTITY_DECIMALS = 3;

/** Screen 0 of the kitchen mode is the ingredients; screen n (1..N) is step n. */
export const INGREDIENTS_SCREEN = 0;

/**
 * Whether the screen is kept on: `off` (not asked, or released), `held` (the browser keeps it on),
 * `unavailable` (the device has no Screen Wake Lock or refused it: the screen may go to sleep).
 */
export const ScreenWake = {
  Off: 'off',
  Held: 'held',
  Unavailable: 'unavailable',
} as const;
export type ScreenWake = (typeof ScreenWake)[keyof typeof ScreenWake];

/** Stable codes of a failed request — the same as the API's `code`. */
export const ApiErrorCode = {
  RecipeNotFound: 'recipe_not_found',
} as const;
export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

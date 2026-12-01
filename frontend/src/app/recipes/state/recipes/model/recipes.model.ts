// Models of the recipes domain — what facades and views see. Pure types: no Angular, no library.
// Same field names as the API contract (T01 § Shared shapes), but separate from the DTOs of data/.

/** One line of the recipe list. */
export interface RecipeSummary {
  readonly id: number;
  readonly title: string;
  readonly servings: number;
  readonly editedAt: string;
}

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
export const Limits = {
  title: 120,
  servingsMin: 1,
  servingsMax: 100,
  linesMax: 100,
  name: 120,
  unit: 20,
  quantityMax: 1_000_000,
  quantityDecimals: 3,
  step: 2000,
} as const;

/** Servings of a new recipe. */
export const Servings_PAR_DEFAUT = 4;

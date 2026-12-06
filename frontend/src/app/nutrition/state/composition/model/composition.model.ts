// Models of the composition domain — what the nutrition screen reads: a recipe (its ingredients) and
// its nutritional composition after the Ciqual table. Pure types: no Angular, no library. Same field
// names as the API contracts (docs/api-recipes.md, docs/api-nutrition.md), separate from the DTOs of data/.

/** An ingredient of a recipe: `name` is required; `quantity` and `unit` may be absent (null). */
export interface Ingredient {
  readonly quantity: number | null;
  readonly unit: string | null;
  readonly name: string;
}

/** The recipe whose composition is shown, as read once when the screen opens; never changed from here. */
export interface NutritionRecipe {
  readonly id: number;
  readonly title: string;
  readonly servings: number;
  readonly ingredients: readonly Ingredient[];
}

/** A food of the Ciqual table: its code and its French name. */
export interface Food {
  readonly code: string;
  readonly name: string;
}

/**
 * One value: `complete` is false when a counted food has no value for it in the table; `known` is false
 * when no counted food has one (none of them, or nothing counted): the value is then unknown, not 0.
 */
export interface Amount {
  readonly value: number;
  readonly complete: boolean;
  readonly known: boolean;
}

/** The values of a nutrition label: energy in kcal, the others in grams. */
export interface Nutrients {
  readonly energyKcal: Amount;
  readonly protein: Amount;
  readonly carbohydrates: Amount;
  readonly sugars: Amount;
  readonly fat: Amount;
  readonly saturatedFat: Amount;
  readonly fibre: Amount;
  readonly salt: Amount;
}

/** How the weight of an ingredient was counted. */
export const Weight = {
  Exact: 'exact',
  Estimated: 'estimated',
  Unknown: 'unknown',
} as const;
export type Weight = (typeof Weight)[keyof typeof Weight];

/** Why a food is counted for an ingredient: found by its name, chosen by the cook, or none. */
export const MatchedBy = {
  Automatic: 'automatic',
  Chosen: 'chosen',
  None: 'none',
} as const;
export type MatchedBy = (typeof MatchedBy)[keyof typeof MatchedBy];

/** An ingredient as counted: the food retained and its weight for the whole recipe (grams). */
export interface IngredientComposition {
  /** The ingredient's name as sent: the key of a choice. */
  readonly name: string;
  readonly food: Food | null;
  readonly matchedBy: MatchedBy;
  readonly grams: number | null;
  readonly weight: Weight;
}

/** The composition of a recipe: the whole recipe, one serving, and each ingredient in the recipe's order. */
export interface Composition {
  readonly servings: number;
  readonly total: Nutrients;
  readonly perServing: Nutrients;
  readonly ingredients: readonly IngredientComposition[];
  /** At least one counted ingredient has an estimated weight. */
  readonly estimated: boolean;
  /** How many ingredients are not counted. */
  readonly uncounted: number;
}

/** A food chosen for an ingredient name (kept for every recipe). */
export interface Choice {
  readonly ingredient: string;
  readonly foodCode: string;
}

/** Stable codes of a failed request — the same as the API's `code`. */
export const ApiErrorCode = {
  RecipeNotFound: 'recipe_not_found',
} as const;
export type ApiErrorCode = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];

/** Food search: the API takes a text of 1 to 100 characters. */
export const SEARCH_MAX_LENGTH = 100;

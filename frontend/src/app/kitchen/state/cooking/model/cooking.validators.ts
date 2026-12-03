// Rules of the kitchen mode: which screen and how many servings an address asks for, and the
// ingredients scaled to the servings chosen. Pure functions, no Angular.
import { INGREDIENTS_SCREEN, Ingredient, QUANTITY_DECIMALS, SERVINGS_LIMITS } from './cooking.model';

const WHOLE_NUMBER = /^\d+$/;
const ROUNDING = 10 ** QUANTITY_DECIMALS;
/** The smallest quantity that can be written with QUANTITY_DECIMALS decimals (0.001). */
const SMALLEST_QUANTITY = 1 / ROUNDING;

/**
 * The screen an address's `?step=` opens, for a recipe of `steps` steps: 0 = ingredients, 1..steps =
 * that step. Beyond the last step → the last one; unreadable or absent (not a whole number) → the
 * ingredients.
 */
export function screenFrom(raw: string | null | undefined, steps: number): number {
  if (!raw || !WHOLE_NUMBER.test(raw)) return INGREDIENTS_SCREEN;
  return Math.min(Number(raw), Math.max(steps, INGREDIENTS_SCREEN));
}

/**
 * The servings an address's `?servings=` asks for: a whole number from 1 to 100, else the recipe's
 * own servings.
 */
export function servingsFrom(raw: string | null | undefined, recipeServings: number): number {
  if (!raw || !WHOLE_NUMBER.test(raw)) return recipeServings;
  const servings = Number(raw);
  return servings >= SERVINGS_LIMITS.min && servings <= SERVINGS_LIMITS.max ? servings : recipeServings;
}

/**
 * A quantity for `to` servings when the recipe gives it for `from`: in proportion, rounded to 3
 * decimals. A quantity that would round to 0 stays at the smallest one that can be written (0.001),
 * so an ingredient never reads "0".
 */
export function scaleQuantity(quantity: number, from: number, to: number): number {
  if (from === to || from <= 0) return quantity;
  const scaled = Math.round(((quantity * to) / from) * ROUNDING) / ROUNDING;
  return quantity > 0 ? Math.max(scaled, SMALLEST_QUANTITY) : scaled;
}

/** The ingredients for `to` servings; an ingredient without a quantity is left as it is. */
export function scaleIngredients(ingredients: readonly Ingredient[], from: number, to: number): Ingredient[] {
  return ingredients.map((i) => (i.quantity === null ? i : { ...i, quantity: scaleQuantity(i.quantity, from, to) }));
}

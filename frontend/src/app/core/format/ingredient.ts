// How a quantity and an ingredient line are written for a French reader — one implementation, used
// by every area that shows ingredients (the recipe card, the kitchen). Pure functions, no Angular.

/** Decimals a quantity may carry (the API's limit, docs/api-recipes.md). */
export const QUANTITY_DECIMALS = 3;

/** An ingredient line as shown: `name` is required; `quantity` and `unit` may be absent (null). */
export interface IngredientLine {
  readonly quantity: number | null;
  readonly unit: string | null;
  readonly name: string;
}

const NUMBER_FORMAT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: QUANTITY_DECIMALS });

/** A quantity as a French reader writes it: "0,5", "1 000 000" (3 decimals at most). */
export function formatQuantity(quantity: number): string {
  return NUMBER_FORMAT.format(quantity);
}

/** "200 g farine": quantity and unit left out when absent. */
export function formatIngredient(ingredient: IngredientLine): string {
  return [ingredient.quantity === null ? '' : formatQuantity(ingredient.quantity), ingredient.unit ?? '', ingredient.name]
    .filter((part) => part !== '')
    .join(' ');
}

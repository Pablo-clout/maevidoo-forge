// Rules of the nutrition screen: which values a label shows and in what order, whether an ingredient
// is counted, and the text a food search sends. Pure functions, no Angular.
import { IngredientComposition, Nutrients, SEARCH_MAX_LENGTH, Weight } from './composition.model';

/** The unit a value is written in. */
export type NutrientUnit = 'kcal' | 'g';

/** One row of the label: `part` = a "of which" row under the one before (sugars, saturated fat). */
export interface NutrientRow {
  readonly key: keyof Nutrients;
  readonly unit: NutrientUnit;
  readonly part: boolean;
}

/** The rows of the label, in the order the owner listed them (task nutrition/T02 AC-2). */
export const NUTRIENT_ROWS: readonly NutrientRow[] = [
  { key: 'energyKcal', unit: 'kcal', part: false },
  { key: 'carbohydrates', unit: 'g', part: false },
  { key: 'sugars', unit: 'g', part: true },
  { key: 'protein', unit: 'g', part: false },
  { key: 'fat', unit: 'g', part: false },
  { key: 'saturatedFat', unit: 'g', part: true },
  { key: 'fibre', unit: 'g', part: false },
  { key: 'salt', unit: 'g', part: false },
];

/** Whether an ingredient counts in the values: a food and a weight (exact or estimated). */
export function isCounted(ingredient: IngredientComposition): boolean {
  return ingredient.food !== null && ingredient.weight !== Weight.Unknown && ingredient.grams !== null;
}

/** Whether one of the values is incomplete (the table lacks it for a counted food). */
export function hasIncomplete(nutrients: Nutrients): boolean {
  return NUTRIENT_ROWS.some((row) => !nutrients[row.key].complete);
}

/**
 * The text a food search sends for what the person typed: spaces trimmed and reduced to one, cut to
 * the API's 100 characters. Empty = nothing to search.
 */
export function searchText(typed: string): string {
  return typed.trim().replace(/\s+/g, ' ').slice(0, SEARCH_MAX_LENGTH).trim();
}

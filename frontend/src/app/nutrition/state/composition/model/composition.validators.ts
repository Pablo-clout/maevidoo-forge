// Rules of the nutrition screen: which values a label shows and in what order, whether an ingredient
// is counted, and the text a food search sends. Pure functions, no Angular.
import { Amount, IngredientComposition, Nutrients, SEARCH_MAX_LENGTH, Weight } from './composition.model';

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

/**
 * Whether a value is unknown: no counted food has a value for that nutrient (the API's `known`), or nothing
 * is counted at all. It is written "—", never "0 g *" (nutrition/T04 AC-3); a known 0 stays a value.
 */
export function isUnknown(amount: Amount): boolean {
  return !amount.known;
}

const GRAPHEMES = new Intl.Segmenter('fr', { granularity: 'grapheme' });

/**
 * The text a food search sends for what the person typed: spaces trimmed and reduced to one, cut to
 * the API's 100 characters (UTF-16 units, as the API counts them) without cutting a character in two:
 * an emoji is kept whole or left out. Empty = nothing to search.
 */
export function searchText(typed: string): string {
  const text = typed.trim().replace(/\s+/g, ' ');
  let cut = '';
  for (const { segment } of GRAPHEMES.segment(text)) {
    if (cut.length + segment.length > SEARCH_MAX_LENGTH) break;
    cut += segment;
  }
  return cut.trim();
}

/** A bracket of a name, closed or left open at its end (the API's rule). */
const BRACKET = /\([^)]*\)?/g;
/** A letter or a digit: a word of the API (\p{L}, \p{N}). */
const WORD = /[\p{L}\p{N}]/u;

/**
 * Whether the API's search has a word to look for in a text: a letter or a digit outside its brackets.
 * « (T45) », « () », « - » or an emoji alone have none: the API would answer `required`.
 */
export function hasSearchWord(text: string): boolean {
  return WORD.test(text.replace(BRACKET, ' '));
}

/**
 * The search a food picker starts with for an ingredient name: its `searchText`, or nothing when the
 * API would refuse it — a name with no word outside its brackets (« (facultatif) », « () »), which the
 * API's search reads as empty (`required`).
 */
export function prefillText(name: string): string {
  const text = searchText(name);
  return hasSearchWord(text) ? text : '';
}

/** The words of a unit as the API compares them (units.csv): folded, dots removed, without a plural s/x. */
function unitWords(unit: string): string {
  return unit
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/\./g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => (word.length >= 3 && /[sx]$/.test(word) ? word.slice(0, -1) : word))
    .join(' ');
}

/** The units that say grams in units.csv (exact, 1 g each), compared as the API does. */
const GRAM_UNITS = new Set(['g', 'gr', 'gramme']);

/**
 * Whether a unit says grams, as the API reads units.csv (« g », « gr. », « grs », « Grammes »): an exact
 * weight equal to the line is then not written twice.
 */
export function isGramUnit(unit: string | null): boolean {
  return unit !== null && GRAM_UNITS.has(unitWords(unit));
}

// Form rules of a recipe: from what the person typed (a draft) to what is sent (RecipeInput),
// with the same limits as the API. Pure functions, no Angular.
import { Ingredient, Limits, Recipe, RecipeInput } from './recipes.model';

/** One ingredient line as typed: three texts. */
export interface LineIngredient {
  readonly quantity: string;
  readonly unit: string;
  readonly name: string;
}

/** The form as typed. Rows are in display order. */
export interface DraftRecipe {
  readonly title: string;
  readonly servings: string;
  readonly ingredients: readonly LineIngredient[];
  readonly steps: readonly string[];
}

/** Stable error codes — the same as the API's `errors[].code`. */
export type CodeError =
  | 'required'
  | 'too_long'
  | 'out_of_range'
  | 'too_many_decimals'
  | 'list_empty'
  | 'list_too_long'
  | 'format'
  | 'conflict';

/**
 * A field error on the rows **as displayed**: `field` = "title", "servings", "ingredients",
 * "steps", "ingredients[2].name", "steps[0].text" — the index is the row the person sees.
 */
export interface ErrorInput {
  readonly field: string;
  readonly code: string;
}

/** For each index sent to the API, the displayed row it came from (empty rows are not sent). */
export interface Match {
  readonly ingredients: readonly number[];
  readonly steps: readonly number[];
}

export type ResultValidation =
  | { readonly valid: true; readonly input: RecipeInput; readonly match: Match }
  | { readonly valid: false; readonly errors: readonly ErrorInput[] };

const Quantity = /^(\d+([.,]\d*)?|[.,]\d+)$/;

/** Reads a typed quantity ("0,5" or "0.5"); empty → null. */
export function readQuantity(text: string): { value: number | null } | { code: CodeError } {
  const brut = text.trim();
  if (brut === '') return { value: null };
  if (!Quantity.test(brut)) return { code: 'format' };
  const normal = brut.replace(',', '.');
  const decimals = (normal.split('.')[1] ?? '').replace(/0+$/, '');
  if (decimals.length > Limits.quantityDecimals) return { code: 'too_many_decimals' };
  const value = Number(normal);
  if (!(value > 0) || value > Limits.quantityMax) return { code: 'out_of_range' };
  // rounded to 3 decimals, as the contract asks (and never in exponent notation once serialised)
  return { value: Math.round(value * 1000) / 1000 };
}

/** Reads typed servings: a whole number from 1 to 100. */
export function readServings(text: string): { value: number } | { code: CodeError } {
  const brut = text.trim();
  if (brut === '') return { code: 'required' };
  if (!/^\d+$/.test(brut)) return { code: 'format' };
  const value = Number(brut);
  if (value < Limits.servingsMin || value > Limits.servingsMax) return { code: 'out_of_range' };
  return { value };
}

const estEmpty = (l: LineIngredient) => !l.quantity.trim() && !l.unit.trim() && !l.name.trim();

/**
 * Checks a draft against the API's limits. Texts are trimmed first (as the API does); a row left
 * entirely empty is ignored. Errors come in display order (the first one is where focus goes).
 */
export function validateInput(draft: DraftRecipe): ResultValidation {
  const errors: ErrorInput[] = [];
  const title = draft.title.trim();
  if (!title) errors.push({ field: 'title', code: 'required' });
  else if (title.length > Limits.title) errors.push({ field: 'title', code: 'too_long' });

  const servings = readServings(draft.servings);
  if ('code' in servings) errors.push({ field: 'servings', code: servings.code });

  const ingredients: Ingredient[] = [];
  const linesIngredients: number[] = [];
  draft.ingredients.forEach((line, i) => {
    if (estEmpty(line)) return;
    const quantity = readQuantity(line.quantity);
    if ('code' in quantity) errors.push({ field: `ingredients[${i}].quantity`, code: quantity.code });
    const unit = line.unit.trim();
    if (unit.length > Limits.unit) errors.push({ field: `ingredients[${i}].unit`, code: 'too_long' });
    const name = line.name.trim();
    if (!name) errors.push({ field: `ingredients[${i}].name`, code: 'required' });
    else if (name.length > Limits.name) errors.push({ field: `ingredients[${i}].name`, code: 'too_long' });
    ingredients.push({ quantity: 'value' in quantity ? quantity.value : null, unit: unit || null, name });
    linesIngredients.push(i);
  });
  if (ingredients.length === 0) errors.push({ field: 'ingredients', code: 'list_empty' });
  else if (ingredients.length > Limits.linesMax) errors.push({ field: 'ingredients', code: 'list_too_long' });

  const steps: { text: string }[] = [];
  const linesSteps: number[] = [];
  draft.steps.forEach((brut, i) => {
    const text = brut.trim();
    if (!text) return;
    if (text.length > Limits.step) errors.push({ field: `steps[${i}].text`, code: 'too_long' });
    steps.push({ text });
    linesSteps.push(i);
  });
  if (steps.length === 0) errors.push({ field: 'steps', code: 'list_empty' });
  else if (steps.length > Limits.linesMax) errors.push({ field: 'steps', code: 'list_too_long' });

  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    input: { title, servings: (servings as { value: number }).value, ingredients, steps },
    match: { ingredients: linesIngredients, steps: linesSteps },
  };
}

/**
 * Moves the server's field errors (indexes of the arrays **sent**) onto the rows displayed, so a
 * 400 shows under the row the person sees even when empty rows were left out before sending.
 */
export function toDisplayedLines(errors: readonly ErrorInput[], match: Match): ErrorInput[] {
  return errors.map(({ field, code }) => ({
    code,
    field: field.replace(/^(ingredients|steps)\[(\d+)\]/, (all, list: 'ingredients' | 'steps', i: string) => {
      const displayed = match[list][Number(i)];
      return displayed === undefined ? all : `${list}[${displayed}]`;
    }),
  }));
}

/** A quantity as a French reader writes it: "0,5", "1 000 000". */
export function formaterQuantity(quantity: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: Limits.quantityDecimals }).format(quantity);
}

/** "200 g farine": quantity and unit left out when absent. */
export function formaterIngredient(ingredient: Ingredient): string {
  return [ingredient.quantity === null ? '' : formaterQuantity(ingredient.quantity), ingredient.unit ?? '', ingredient.name]
    .filter((part) => part !== '')
    .join(' ');
}

/** An empty ingredient row. */
export const Line_Ingredient_Empty: LineIngredient = { quantity: '', unit: '', name: '' };

/** The draft of a recipe being changed: what is stored, as texts (decimal comma). */
export function toDraft(recipe: Recipe): DraftRecipe {
  return {
    title: recipe.title,
    servings: String(recipe.servings),
    ingredients: recipe.ingredients.map((i) => ({
      quantity: i.quantity === null ? '' : String(i.quantity).replace('.', ','),
      unit: i.unit ?? '',
      name: i.name,
    })),
    steps: recipe.steps.map((e) => e.text),
  };
}

// Form rules of a recipe: from what the person typed (a draft) to what is sent (RecipeInput),
// with the same limits as the API. Pure functions, no Angular.
import { FieldErrorCode, Ingredient, LIMITS, Recipe, RecipeInput } from './recipes.model';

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

/**
 * A field error on the rows **as displayed**: `field` = "title", "servings", "ingredients",
 * "steps", "ingredients[2].name", "steps[0].text" — the index is the row the person sees.
 */
export interface ErrorInput {
  readonly field: string;
  readonly code: FieldErrorCode;
}

/** For each index sent to the API, the displayed row it came from (empty rows are not sent). */
export interface Match {
  readonly ingredients: readonly number[];
  readonly steps: readonly number[];
}

export type ResultValidation =
  | { readonly valid: true; readonly input: RecipeInput; readonly match: Match }
  | { readonly valid: false; readonly errors: readonly ErrorInput[] };

const QUANTITY_PATTERN = /^(\d+([.,]\d*)?|[.,]\d+)$/;

/** Reads a typed quantity ("0,5" or "0.5"); empty → null. */
export function readQuantity(text: string): { value: number | null } | { code: FieldErrorCode } {
  const raw = text.trim();
  if (raw === '') return { value: null };
  if (!QUANTITY_PATTERN.test(raw)) return { code: FieldErrorCode.Format };
  const normal = raw.replace(',', '.');
  const decimals = (normal.split('.')[1] ?? '').replace(/0+$/, '');
  if (decimals.length > LIMITS.quantityDecimals) return { code: FieldErrorCode.TooManyDecimals };
  const value = Number(normal);
  if (!(value > 0) || value > LIMITS.quantityMax) return { code: FieldErrorCode.OutOfRange };
  // rounded to 3 decimals, as the contract asks (and never in exponent notation once serialised)
  return { value: Math.round(value * 1000) / 1000 };
}

/** Reads typed servings: a whole number from 1 to 100. */
export function readServings(text: string): { value: number } | { code: FieldErrorCode } {
  const raw = text.trim();
  if (raw === '') return { code: FieldErrorCode.Required };
  if (!/^\d+$/.test(raw)) return { code: FieldErrorCode.Format };
  const value = Number(raw);
  if (value < LIMITS.servingsMin || value > LIMITS.servingsMax) return { code: FieldErrorCode.OutOfRange };
  return { value };
}

const isEmpty = (l: LineIngredient) => !l.quantity.trim() && !l.unit.trim() && !l.name.trim();

/**
 * Checks a draft against the API's limits. Texts are trimmed first (as the API does); a row left
 * entirely empty is ignored. Errors come in display order (the first one is where focus goes).
 */
export function validateInput(draft: DraftRecipe): ResultValidation {
  const errors: ErrorInput[] = [];
  const title = draft.title.trim();
  if (!title) errors.push({ field: 'title', code: FieldErrorCode.Required });
  else if (title.length > LIMITS.title) errors.push({ field: 'title', code: FieldErrorCode.TooLong });

  const servings = readServings(draft.servings);
  if ('code' in servings) errors.push({ field: 'servings', code: servings.code });

  const ingredients: Ingredient[] = [];
  const linesIngredients: number[] = [];
  draft.ingredients.forEach((line, i) => {
    if (isEmpty(line)) return;
    const quantity = readQuantity(line.quantity);
    if ('code' in quantity) errors.push({ field: `ingredients[${i}].quantity`, code: quantity.code });
    const unit = line.unit.trim();
    if (unit.length > LIMITS.unit) errors.push({ field: `ingredients[${i}].unit`, code: FieldErrorCode.TooLong });
    const name = line.name.trim();
    if (!name) errors.push({ field: `ingredients[${i}].name`, code: FieldErrorCode.Required });
    else if (name.length > LIMITS.name) errors.push({ field: `ingredients[${i}].name`, code: FieldErrorCode.TooLong });
    ingredients.push({ quantity: 'value' in quantity ? quantity.value : null, unit: unit || null, name });
    linesIngredients.push(i);
  });
  if (ingredients.length === 0) errors.push({ field: 'ingredients', code: FieldErrorCode.ListEmpty });
  else if (ingredients.length > LIMITS.linesMax) errors.push({ field: 'ingredients', code: FieldErrorCode.ListTooLong });

  const steps: { text: string }[] = [];
  const linesSteps: number[] = [];
  draft.steps.forEach((raw, i) => {
    const text = raw.trim();
    if (!text) return;
    if (text.length > LIMITS.step) errors.push({ field: `steps[${i}].text`, code: FieldErrorCode.TooLong });
    steps.push({ text });
    linesSteps.push(i);
  });
  if (steps.length === 0) errors.push({ field: 'steps', code: FieldErrorCode.ListEmpty });
  else if (steps.length > LIMITS.linesMax) errors.push({ field: 'steps', code: FieldErrorCode.ListTooLong });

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
export function formatQuantity(quantity: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: LIMITS.quantityDecimals }).format(quantity);
}

/** "200 g farine": quantity and unit left out when absent. */
export function formatIngredient(ingredient: Ingredient): string {
  return [ingredient.quantity === null ? '' : formatQuantity(ingredient.quantity), ingredient.unit ?? '', ingredient.name]
    .filter((part) => part !== '')
    .join(' ');
}

/** An empty ingredient row. */
export const EMPTY_INGREDIENT_LINE: LineIngredient = { quantity: '', unit: '', name: '' };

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

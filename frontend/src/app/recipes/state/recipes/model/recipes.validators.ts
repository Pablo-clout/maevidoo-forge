// Form rules of a recipe: from what the person typed (a draft) to what is sent (RecipeInput),
// with the same limits as the API. Pure functions, no Angular.
import { DEFAULT_CATEGORY, FieldErrorCode, Ingredient, LIMITS, Recipe, RecipeCategory, RecipeInput } from './recipes.model';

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
  readonly category: RecipeCategory;
  readonly ingredients: readonly LineIngredient[];
  readonly steps: readonly string[];
  /** The tags chosen (chips), already cleaned. */
  readonly tags: readonly string[];
}

/**
 * A field error on the rows **as displayed**: `field` = "title", "servings", "category", "tags",
 * "ingredients", "steps", "ingredients[2].name", "steps[0].text" — the index is the row the person sees.
 * The tags are one field: an error on one of them (`tags[1]` from the API, index kept) shows under it.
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

/** Tab, line feed, carriage return: the only control characters a text may hold. */
const ALLOWED_CONTROLS: ReadonlySet<number> = new Set([0x09, 0x0a, 0x0d]);

const QUANTITY_PATTERN = /^(\d+([.,]\d*)?|[.,]\d+)$/;

/**
 * Whether a name or a unit holds only characters the API accepts (`format` otherwise): no control
 * character but tab, carriage return and line feed (as `InputText.isText`), and no lone half of a
 * surrogate pair. Pasted text can hold one.
 */
export function isText(text: string): boolean {
  for (const character of text) {
    // a lone surrogate half comes out of the iteration alone; a pair comes out whole (above U+FFFF)
    const code = character.codePointAt(0) ?? 0;
    const control = (code < 0x20 && !ALLOWED_CONTROLS.has(code)) || (code >= 0x7f && code <= 0x9f);
    if (control || (code >= 0xd800 && code <= 0xdfff)) return false;
  }
  return true;
}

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

/** A tag as the API stores it: trimmed, inner spaces reduced to one, in lower case. */
export function cleanTag(tag: string): string {
  return tag.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr');
}

/** Checks the tags chosen (cleaned again, empty ones dropped, duplicates merged) against the API's limits. */
export function readTags(chosen: readonly string[]): { value: string[] } | { code: FieldErrorCode } {
  const tags = [...new Set(chosen.map(cleanTag).filter((t) => t !== ''))];
  if (tags.length > LIMITS.tagsMax) return { code: FieldErrorCode.ListTooLong };
  if (tags.some((t) => t.length > LIMITS.tag)) return { code: FieldErrorCode.TooLong };
  return { value: tags };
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
    else if (!isText(unit)) errors.push({ field: `ingredients[${i}].unit`, code: FieldErrorCode.Format });
    const name = line.name.trim();
    if (!name) errors.push({ field: `ingredients[${i}].name`, code: FieldErrorCode.Required });
    else if (name.length > LIMITS.name) errors.push({ field: `ingredients[${i}].name`, code: FieldErrorCode.TooLong });
    else if (!isText(name)) errors.push({ field: `ingredients[${i}].name`, code: FieldErrorCode.Format });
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

  const tags = readTags(draft.tags);
  if ('code' in tags) errors.push({ field: 'tags', code: tags.code });

  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    input: {
      title,
      servings: (servings as { value: number }).value,
      category: draft.category,
      ingredients,
      steps,
      tags: (tags as { value: string[] }).value,
    },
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

/** The field of one tag in a server error (`tags[1]`): shown under the tags field. */
export const TAG_ENTRY = /^tags\[\d+\]$/;

/** An empty ingredient row. */
export const EMPTY_INGREDIENT_LINE: LineIngredient = { quantity: '', unit: '', name: '' };

/** A stored quantity as the form shows it: decimal comma, empty when there is none. */
export function quantityText(quantity: number | null): string {
  return quantity === null ? '' : String(quantity).replace('.', ',');
}

/** The draft of a recipe being changed: what is stored, as texts (decimal comma). */
export function toDraft(recipe: Recipe): DraftRecipe {
  return {
    title: recipe.title,
    servings: String(recipe.servings),
    category: recipe.category,
    ingredients: recipe.ingredients.map((i) => ({
      quantity: quantityText(i.quantity),
      unit: i.unit ?? '',
      name: i.name,
    })),
    steps: recipe.steps.map((e) => e.text),
    tags: [...recipe.tags],
  };
}

/** The draft of a new recipe: one empty row of each, the default servings and category. */
export function newDraft(servings: number): DraftRecipe {
  return {
    title: '',
    servings: String(servings),
    category: DEFAULT_CATEGORY,
    ingredients: [EMPTY_INGREDIENT_LINE],
    steps: [''],
    tags: [],
  };
}

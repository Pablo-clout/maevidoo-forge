import { AppError } from '@app/shared-state/core';
import { ErrorInput, Limits, formaterQuantity } from '../state/recipes';

/** A text to show: a Transloco key and its parameters. */
export interface Text {
  readonly key: string;
  readonly params?: Record<string, string | number>;
}

/** Parameters of each error code, by field ("ingredients[2].name" → the `name` limits). */
function parametres(field: string, code: string): Record<string, string | number> {
  const nameField = field.replace(/^.*\./, '').replace(/\[\d+\]$/, '');
  const max: Record<string, number> = { title: Limits.title, name: Limits.name, unit: Limits.unit, text: Limits.step };
  switch (code) {
    case 'too_long':
      return { max: formaterQuantity(max[nameField] ?? 0) };
    case 'out_of_range':
      return nameField === 'servings'
        ? { min: Limits.servingsMin, max: Limits.servingsMax }
        : { min: formaterQuantity(0.001), max: formaterQuantity(Limits.quantityMax) };
    case 'too_many_decimals':
      return { max: Limits.quantityDecimals };
    case 'format':
      return { example: nameField === 'servings' ? '4' : formaterQuantity(0.5) };
    case 'list_empty':
      return { quoi: field === 'ingredients' ? 'form.atLeast.ingredient' : 'form.atLeast.step' };
    case 'list_too_long':
      return { max: Limits.linesMax };
    default:
      return {};
  }
}

/**
 * The message under a field, from its error code (`errors.<code>` of en.json) — never the
 * server's text. `params.quoi`, when present, is itself a key the view translates first.
 */
export function messageOfField(error: ErrorInput): Text {
  return { key: `errors.${error.code}`, params: parametres(error.field, error.code) };
}

/**
 * The message of a failed save, decided on the status (0, 502, 504: no readable body), the text
 * chosen by the error's `code` when readable: 409 → changed elsewhere, 404 → deleted in the meantime,
 * 400 → the fields say it (a general line only when no field can), anything else → failed, input kept.
 */
export function saveMessage(error: AppError, fieldsShown: boolean): Text | null {
  if (error.status === 409) return { key: 'errors.stale_version' };
  if (error.status === 404) return { key: 'errors.recipe_not_found' };
  if (error.status === 400) {
    if (fieldsShown) return null;
    return { key: error.code === 'unreadable_request' ? 'errors.unreadable_request' : 'errors.invalid_input' };
  }
  return { key: 'errors.internal_error' };
}

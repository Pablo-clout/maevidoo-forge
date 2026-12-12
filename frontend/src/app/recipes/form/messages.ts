import { AppError, HttpStatus } from '@app/shared-state/core';
import { formatQuantity } from '../../core/format/ingredient';
import { ApiErrorCode, ErrorInput, FieldErrorCode, LIMITS, TAG_ENTRY } from '../state/recipes';

/** A text to show: a Transloco key and its parameters. */
export interface Text {
  readonly key: string;
  readonly params?: Record<string, string | number>;
}

/** The i18n key of an error code (`errors.<code>` of fr.json). */
function errorKey(code: FieldErrorCode | ApiErrorCode): string {
  return `errors.${code}`;
}

/** The longest text allowed for each kind of field ("ingredients[2].name" → `name`). */
const MAX_LENGTH: Readonly<Record<string, number>> = {
  title: LIMITS.title,
  name: LIMITS.name,
  unit: LIMITS.unit,
  text: LIMITS.step,
  tags: LIMITS.tag,
};

/** Fields whose errors have their own texts (`errors.<field>.<code>` of fr.json). */
const OWN_MESSAGES: readonly string[] = ['tags', 'category'];

/** A text field of an ingredient row, whose `format` error is about its characters, not a number. */
const TEXT_FIELD = /\.(name|unit)$/;

/** Smallest quantity the API accepts: one unit of the last allowed decimal. */
const QUANTITY_MIN = 10 ** -LIMITS.quantityDecimals;

/** Parameters of each error code, by field ("ingredients[2].name" → the `name` limits). */
function paramsOf(field: string, code: FieldErrorCode): Record<string, string | number> {
  const fieldName = field.replace(/^.*\./, '').replace(/\[\d+\]$/, '');
  switch (code) {
    case FieldErrorCode.TooLong:
      return { max: formatQuantity(MAX_LENGTH[fieldName] ?? 0) };
    case FieldErrorCode.OutOfRange:
      return fieldName === 'servings'
        ? { min: LIMITS.servingsMin, max: LIMITS.servingsMax }
        : { min: formatQuantity(QUANTITY_MIN), max: formatQuantity(LIMITS.quantityMax) };
    case FieldErrorCode.TooManyDecimals:
      return { max: LIMITS.quantityDecimals };
    case FieldErrorCode.Format:
      return { example: fieldName === 'servings' ? String(LIMITS.servingsExample) : formatQuantity(LIMITS.quantityExample) };
    case FieldErrorCode.ListEmpty:
      return { what: field === 'ingredients' ? 'form.atLeast.ingredient' : 'form.atLeast.step' };
    case FieldErrorCode.ListTooLong:
      return { max: fieldName === 'tags' ? LIMITS.tagsMax : LIMITS.linesMax };
    case FieldErrorCode.Required:
    case FieldErrorCode.Conflict:
      return {};
  }
}

/**
 * The message under a field, from its error code (`errors.<code>` of fr.json) — never the
 * server's text. `params.what`, when present, is itself a key the view translates first.
 */
export function messageOfField(error: ErrorInput): Text {
  // one tag refused by the server for its length: the front already checks the 30 characters, so it is
  // the stored, folded form that is too long (a word in hangul) — saying "30 at most" would be false
  if (TAG_ENTRY.test(error.field) && error.code === FieldErrorCode.TooLong) return { key: 'errors.tags.entry_too_long' };
  // the tags are one field holding several entries, the category a choice: their texts are their own
  const field = error.field.replace(/\[\d+\]$/, '');
  if (OWN_MESSAGES.includes(field)) {
    return { key: `errors.${field}.${error.code}`, params: paramsOf(error.field, error.code) };
  }
  // a name or a unit has no format but its characters: a control character pasted in it
  if (error.code === FieldErrorCode.Format && TEXT_FIELD.test(error.field)) return { key: 'errors.text.format' };
  return { key: errorKey(error.code), params: paramsOf(error.field, error.code) };
}

/**
 * The message of a failed save, decided on the status (0, 502, 504: no readable body), the text
 * chosen by the error's `code` when readable: 409 → changed elsewhere, 404 → deleted in the meantime,
 * 400 → the fields say it (a general line only when no field can), anything else → failed, input kept.
 */
export function saveMessage(error: AppError, fieldsShown: boolean): Text | null {
  switch (error.status) {
    case HttpStatus.Conflict:
      return { key: errorKey(ApiErrorCode.StaleVersion) };
    case HttpStatus.NotFound:
      return { key: errorKey(ApiErrorCode.RecipeNotFound) };
    case HttpStatus.BadRequest:
      if (fieldsShown) return null;
      return {
        key: errorKey(error.code === ApiErrorCode.UnreadableRequest ? ApiErrorCode.UnreadableRequest : ApiErrorCode.InvalidInput),
      };
    default:
      return { key: errorKey(ApiErrorCode.InternalError) };
  }
}

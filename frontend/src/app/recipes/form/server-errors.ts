import { AppError, HttpStatus } from '@app/shared-state/core';
import { ErrorInput, isFieldErrorCode } from '../state/recipes';

/** The fields of the API that the form shows: its own fields, a row's fields, and each tag (`tags[2]`, shown on the tag field). */
const FORM_FIELD_PATTERN = /^(title|servings|category|tags)$|^(ingredients|steps)(\[\d+\]\.(quantity|unit|name|text))?$|^tags\[\d+\]$/;

/** The field errors of a 400 that a field of the form can show (indexes as sent); unknown codes are left out. */
export function errorsOfFields(error: AppError): ErrorInput[] {
  if (error.status !== HttpStatus.BadRequest) return [];
  const shown: ErrorInput[] = [];
  for (const { field, code } of error.fields) {
    if (FORM_FIELD_PATTERN.test(field) && isFieldErrorCode(code)) shown.push({ field, code });
  }
  return shown;
}

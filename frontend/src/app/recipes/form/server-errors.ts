import { AppError, HttpStatus } from '@app/shared-state/core';
import { ErrorInput, isFieldErrorCode } from '../state/recipes';

const FORM_FIELD_PATTERN = /^(title|servings|ingredients|steps)(\[\d+\]\.(quantity|unit|name|text))?$/;

/** The field errors of a 400 that a field of the form can show (indexes as sent); unknown codes are left out. */
export function errorsOfFields(error: AppError): ErrorInput[] {
  if (error.status !== HttpStatus.BadRequest) return [];
  const shown: ErrorInput[] = [];
  for (const { field, code } of error.fields) {
    if (FORM_FIELD_PATTERN.test(field) && isFieldErrorCode(code)) shown.push({ field, code });
  }
  return shown;
}

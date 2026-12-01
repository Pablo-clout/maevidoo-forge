import { AppError } from '@app/shared-state/core';
import { ErrorInput } from '../state/recipes';

const Field_DU_Form = /^(title|servings|ingredients|steps)(\[\d+\]\.(quantity|unit|name|text))?$/;

/** The field errors of a 400 that a field of the form can show (indexes as sent). */
export function errorsOfFields(error: AppError): ErrorInput[] {
  if (error.status !== 400) return [];
  return error.fields.filter((c) => Field_DU_Form.test(c.field)).map((c) => ({ field: c.field, code: c.code }));
}

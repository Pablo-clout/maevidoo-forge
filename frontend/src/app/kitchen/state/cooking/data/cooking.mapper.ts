import { HttpErrorResponse } from '@angular/common/http';
import { AppError, appError } from '@app/shared-state/core';
import { CookingRecipe } from '../model/cooking.model';
import { RecipeDto } from './cooking.dto';

/** The code of the error made of an answer that is not the contract's recipe (see `isRecipeDto`). */
export const MALFORMED_ANSWER = 'malformed_answer';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNumberOrNull = (v: unknown) => v === null || typeof v === 'number';
const isStringOrNull = (v: unknown) => v === null || typeof v === 'string';

/** Whether an answer has the shape of the contract's recipe, for the fields the kitchen mode reads. */
export function isRecipeDto(value: unknown): value is RecipeDto {
  return (
    isObject(value) &&
    typeof value['id'] === 'number' &&
    typeof value['title'] === 'string' &&
    typeof value['servings'] === 'number' &&
    Array.isArray(value['ingredients']) &&
    value['ingredients'].every(
      (i) => isObject(i) && isNumberOrNull(i['quantity']) && isStringOrNull(i['unit']) && typeof i['name'] === 'string',
    ) &&
    Array.isArray(value['steps']) &&
    value['steps'].every((s) => isObject(s) && typeof s['text'] === 'string')
  );
}

/**
 * An answer the server gave but the app cannot read (not the contract's recipe) → a server fault
 * (500, `malformed_answer`), never "no answer" (0): the screen shows it as an error.
 */
export function malformedAnswer(): AppError {
  return appError(500, MALFORMED_ANSWER);
}

export function toCookingRecipe(dto: RecipeDto): CookingRecipe {
  return {
    id: dto.id,
    title: dto.title,
    servings: dto.servings,
    ingredients: dto.ingredients.map((i) => ({ quantity: i.quantity, unit: i.unit, name: i.name })),
    steps: dto.steps.map((s) => ({ text: s.text })),
  };
}

/**
 * Any transport failure → the project's error model. `status` 0 = no answer (network); `code` is
 * read when the body is the contract's JSON. The kitchen mode reads a recipe only: no field errors.
 */
export function toAppError(error: unknown): AppError {
  if (!(error instanceof HttpErrorResponse)) return appError(0);
  const body: unknown = error.error;
  return appError(error.status, isObject(body) && typeof body['code'] === 'string' ? body['code'] : null);
}

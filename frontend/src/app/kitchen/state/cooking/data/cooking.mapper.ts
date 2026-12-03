import { HttpErrorResponse } from '@angular/common/http';
import { AppError, appError } from '@app/shared-state/core';
import { CookingRecipe } from '../model/cooking.model';
import { RecipeDto } from './cooking.dto';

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
  const code =
    typeof body === 'object' && body !== null && typeof (body as Record<string, unknown>)['code'] === 'string'
      ? ((body as Record<string, unknown>)['code'] as string)
      : null;
  return appError(error.status, code);
}

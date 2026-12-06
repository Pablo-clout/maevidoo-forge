import { HttpErrorResponse } from '@angular/common/http';
import { AppError, appError } from '@app/shared-state/core';
import { Amount, Composition, Food, Ingredient, NutritionRecipe, Nutrients } from '../model/composition.model';
import { AmountDto, CompositionDto, CompositionInputDto, FoodDto, NutrientsDto, RecipeDto } from './composition.dto';

export function toNutritionRecipe(dto: RecipeDto): NutritionRecipe {
  return {
    id: dto.id,
    title: dto.title,
    servings: dto.servings,
    ingredients: dto.ingredients.map((i) => ({ quantity: i.quantity, unit: i.unit, name: i.name })),
  };
}

/** The body of `POST /api/nutrition/composition`: the recipe's servings and ingredients, as read. */
export function toCompositionInput(servings: number, ingredients: readonly Ingredient[]): CompositionInputDto {
  return { servings, ingredients: ingredients.map((i) => ({ quantity: i.quantity, unit: i.unit, name: i.name })) };
}

export function toFood(dto: FoodDto): Food {
  return { code: dto.code, name: dto.name };
}

function toAmount(dto: AmountDto): Amount {
  return { value: dto.value, complete: dto.complete, known: dto.known };
}

function toNutrients(dto: NutrientsDto): Nutrients {
  return {
    energyKcal: toAmount(dto.energyKcal),
    protein: toAmount(dto.protein),
    carbohydrates: toAmount(dto.carbohydrates),
    sugars: toAmount(dto.sugars),
    fat: toAmount(dto.fat),
    saturatedFat: toAmount(dto.saturatedFat),
    fibre: toAmount(dto.fibre),
    salt: toAmount(dto.salt),
  };
}

export function toComposition(dto: CompositionDto): Composition {
  return {
    servings: dto.servings,
    total: toNutrients(dto.total),
    perServing: toNutrients(dto.perServing),
    ingredients: dto.ingredients.map((i) => ({
      name: i.name,
      food: i.food ? toFood(i.food) : null,
      matchedBy: i.matchedBy,
      grams: i.grams,
      weight: i.weight,
    })),
    estimated: dto.estimated,
    uncounted: dto.uncounted,
  };
}

/**
 * Any transport failure → the project's error model. `status` 0 = no answer (network); `code` is
 * read when the body is the contract's JSON. The screen decides on `status` only.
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

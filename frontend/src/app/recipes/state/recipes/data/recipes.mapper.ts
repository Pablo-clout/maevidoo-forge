import { HttpErrorResponse } from '@angular/common/http';
import { AppError, FieldErrorOf, appError } from '@app/shared-state/core';
import {
  DEFAULT_CATEGORY,
  DEFAULT_SERVINGS,
  PhotoRef,
  Recipe,
  RecipeCategory,
  RecipePage,
  RecipeReading,
  RecipeSummary,
  RecipeInput,
  TagSummary,
  isRecipeCategory,
} from '../model/recipes.model';
import { DraftRecipe, EMPTY_INGREDIENT_LINE, quantityText } from '../model/recipes.validators';
import { PhotoListDto, PhotoRefDto, RecipeDto, RecipePageDto, RecipeReadingDto, RecipeSummaryDto, RecipeInputDto, TagPageDto } from './recipes.dto';

/** A category code the app does not know yet (a newer API) reads as the default one rather than breaking. */
function toCategory(code: string): RecipeCategory {
  return isRecipeCategory(code) ? code : DEFAULT_CATEGORY;
}

export function toSummary(dto: RecipeSummaryDto): RecipeSummary {
  return {
    id: dto.id,
    title: dto.title,
    servings: dto.servings,
    category: toCategory(dto.category),
    tags: [...dto.tags],
    editedAt: dto.editedAt,
    coverPhotoId: dto.coverPhotoId ?? null,
  };
}

/** The photos of a recipe, cover first. */
export function toPhotos(dto: PhotoListDto | PhotoRefDto[] | undefined): PhotoRef[] {
  const photos = Array.isArray(dto) ? dto : (dto?.photos ?? []);
  return photos.map((p) => ({ id: p.id }));
}

/** The tags of one page, as the API sorts them. */
export function toTags(dto: TagPageDto): TagSummary[] {
  return dto.items.map((t) => ({ name: t.name, recipes: t.recipes }));
}

export function toPage(dto: RecipePageDto): RecipePage {
  return { items: dto.items.map(toSummary), page: dto.page, hasMore: dto.page + 1 < dto.totalPages };
}

export function toRecipe(dto: RecipeDto): Recipe {
  return {
    id: dto.id,
    title: dto.title,
    servings: dto.servings,
    category: toCategory(dto.category),
    ingredients: dto.ingredients.map((i) => ({ quantity: i.quantity, unit: i.unit, name: i.name })),
    steps: dto.steps.map((e) => ({ text: e.text })),
    tags: [...dto.tags],
    photos: toPhotos(dto.photos),
    version: dto.version,
    createdAt: dto.createdAt,
    editedAt: dto.editedAt,
  };
}

export function toInputDto(input: RecipeInput): RecipeInputDto {
  return {
    title: input.title,
    servings: input.servings,
    category: input.category,
    ingredients: input.ingredients.map((i) => ({ quantity: i.quantity, unit: i.unit, name: i.name })),
    steps: input.steps.map((e) => ({ text: e.text })),
    tags: [...input.tags],
  };
}

/** The draft read on a photo; a category the app does not know reads as not read (null). */
export function toReading(dto: RecipeReadingDto): RecipeReading {
  return {
    title: dto.title,
    servings: dto.servings,
    category: isRecipeCategory(dto.category) ? dto.category : null,
    ingredients: dto.ingredients.map((i) => ({ quantity: i.quantity, unit: i.unit, name: i.name })),
    steps: dto.steps.map((e) => ({ text: e.text })),
    tags: [...dto.tags],
  };
}

/**
 * The "new recipe" form filled with a recipe read on a photo: what was not read is what an empty
 * form holds — no title, 4 servings, the category « Plat », one empty ingredient or step row when
 * none was read; quantities as the form shows them (decimal comma), as for an edit (`toDraft`).
 */
export function draftFromReading(reading: RecipeReading): DraftRecipe {
  return {
    title: reading.title ?? '',
    servings: String(reading.servings ?? DEFAULT_SERVINGS),
    category: reading.category ?? DEFAULT_CATEGORY,
    ingredients:
      reading.ingredients.length > 0
        ? reading.ingredients.map((i) => ({ quantity: quantityText(i.quantity), unit: i.unit ?? '', name: i.name }))
        : [EMPTY_INGREDIENT_LINE],
    steps: reading.steps.length > 0 ? reading.steps.map((e) => e.text) : [''],
    tags: [...reading.tags],
  };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Any transport failure → the project's error model. `status` 0 = no answer (network); a body that
 * is not the contract's JSON (the dev proxy's 502/504 in plain text) leaves `code` null.
 */
export function toAppError(error: unknown): AppError {
  if (!(error instanceof HttpErrorResponse)) return appError(0);
  const body = error.error;
  if (!isObject(body) || typeof body['code'] !== 'string') return appError(error.status);
  const fields: FieldErrorOf[] = Array.isArray(body['errors'])
    ? body['errors']
        .filter((e): e is Record<string, unknown> => isObject(e) && typeof e['field'] === 'string' && typeof e['code'] === 'string')
        .map((e) => ({ field: e['field'] as string, code: e['code'] as string }))
    : [];
  return appError(error.status, body['code'], fields);
}

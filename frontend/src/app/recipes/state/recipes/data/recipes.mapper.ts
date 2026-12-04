import { HttpErrorResponse } from '@angular/common/http';
import { AppError, FieldErrorOf, appError } from '@app/shared-state/core';
import { DEFAULT_CATEGORY, PhotoRef, Recipe, RecipeCategory, RecipePage, RecipeSummary, RecipeInput, TagSummary, isRecipeCategory } from '../model/recipes.model';
import { PhotoListDto, PhotoRefDto, RecipeDto, RecipePageDto, RecipeResumeDto, RecipeInputDto, TagPageDto } from './recipes.dto';

/** A category code the app does not know yet (a newer API) reads as the default one rather than breaking. */
function toCategory(code: string): RecipeCategory {
  return isRecipeCategory(code) ? code : DEFAULT_CATEGORY;
}

export function toResume(dto: RecipeResumeDto): RecipeSummary {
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
  return { items: dto.items.map(toResume), page: dto.page, hasMore: dto.page + 1 < dto.totalPages };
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

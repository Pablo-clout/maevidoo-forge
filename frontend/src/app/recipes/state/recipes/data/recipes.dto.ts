// DTOs of the HTTP contract `/api/recipes` (docs/api-recipes.md),
// written by hand. They never leave data/: the mapper turns them into models.

export interface RecipeSummaryDto {
  id: number;
  title: string;
  servings: number;
  category: string;
  tags: string[];
  editedAt: string;
  /** The first photo, null when none. Absent from an API older than the photos: read as null. */
  coverPhotoId?: number | null;
}

/** One photo of a recipe. */
export interface PhotoRefDto {
  id: number;
}

/** POST, PUT …/cover and DELETE of `/api/recipes/{id}/photos…`: the recipe's photos, cover first. */
export interface PhotoListDto {
  photos: PhotoRefDto[];
}

/** `GET /api/recipes/tags`: one tag in use. */
export interface TagSummaryDto {
  name: string;
  recipes: number;
}

/** `GET /api/recipes/tags`: one page of the tags. */
export interface TagPageDto {
  items: TagSummaryDto[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

/** `GET /api/recipes`: one page of the list. */
export interface RecipePageDto {
  items: RecipeSummaryDto[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface IngredientDto {
  quantity: number | null;
  unit: string | null;
  name: string;
}

export interface StepDto {
  text: string;
}

export interface RecipeDto {
  id: number;
  title: string;
  servings: number;
  category: string;
  ingredients: IngredientDto[];
  steps: StepDto[];
  tags: string[];
  /** Cover first. Absent from an API older than the photos: read as none. */
  photos?: PhotoRefDto[];
  version: number;
  createdAt: string;
  editedAt: string;
}

export interface RecipeInputDto {
  title: string;
  servings: number;
  category: string;
  ingredients: IngredientDto[];
  steps: StepDto[];
  tags: string[];
}

export interface RecipeEditDto extends RecipeInputDto {
  version: number;
}

/** `POST /api/recipes/readings`: the draft read on a photo; no field is ever absent (null or []). */
export interface RecipeReadingDto {
  title: string | null;
  servings: number | null;
  category: string | null;
  ingredients: IngredientDto[];
  steps: StepDto[];
  tags: string[];
}

/** RFC 9457 problem body. Only `code` and `errors[].field|code` are read; texts never are. */
export interface ErrorDto {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code: string;
  errors?: { field: string; code: string; message: string }[];
}

// DTOs of the HTTP contract `/api/recipes` (docs/api-recipes.md),
// written by hand. They never leave data/: the mapper turns them into models.

export interface RecipeResumeDto {
  id: number;
  title: string;
  servings: number;
  category: string;
  tags: string[];
  editedAt: string;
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
  items: RecipeResumeDto[];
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

/** RFC 9457 problem body. Only `code` and `errors[].field|code` are read; texts never are. */
export interface ErrorDto {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code: string;
  errors?: { field: string; code: string; message: string }[];
}

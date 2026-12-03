// DTOs of the HTTP contract `GET /api/recipes/{id}` (docs/api-recipes.md), written by hand: only the
// fields the kitchen mode reads. They never leave data/: the mapper turns them into models.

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
  ingredients: IngredientDto[];
  steps: StepDto[];
}

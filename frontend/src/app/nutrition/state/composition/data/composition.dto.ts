// DTOs of the HTTP contracts the nutrition screen uses, written by hand: `GET /api/recipes/{id}`
// (docs/api-recipes.md, only the fields read here) and the nutrition API (docs/api-nutrition.md).
// They never leave data/: the mapper turns them into models.

export interface IngredientDto {
  quantity: number | null;
  unit: string | null;
  name: string;
}

export interface RecipeDto {
  id: number;
  title: string;
  servings: number;
  ingredients: IngredientDto[];
}

export interface CompositionInputDto {
  servings: number;
  ingredients: IngredientDto[];
}

export interface FoodDto {
  code: string;
  name: string;
}

export interface AmountDto {
  value: number;
  complete: boolean;
  known: boolean;
}

export interface NutrientsDto {
  energyKcal: AmountDto;
  protein: AmountDto;
  carbohydrates: AmountDto;
  sugars: AmountDto;
  fat: AmountDto;
  saturatedFat: AmountDto;
  fibre: AmountDto;
  salt: AmountDto;
}

export interface IngredientCompositionDto {
  name: string;
  food: FoodDto | null;
  matchedBy: 'automatic' | 'chosen' | 'none';
  grams: number | null;
  weight: 'exact' | 'estimated' | 'unknown';
}

export interface CompositionDto {
  servings: number;
  total: NutrientsDto;
  perServing: NutrientsDto;
  ingredients: IngredientCompositionDto[];
  estimated: boolean;
  uncounted: number;
}

/** `Page<Food>` of the contract (`{ items, page, size, totalItems, totalPages }`): only the items are read (the first page is shown). */
export interface FoodPageDto {
  items: FoodDto[];
}

export interface ChoiceInputDto {
  ingredient: string;
  foodCode: string;
}

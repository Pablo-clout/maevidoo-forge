// Public surface of the recipes domain: the facade contract, the models, the form rules, the
// providers. Nothing else is imported from outside the domain.
export { ListPage, RecipesFacade, type TargetEdit } from './facade/recipes.facade';
export * from './model/recipes.model';
export * from './model/recipes.validators';
export { provideRecipesDomain, provideRecipesDomainMock } from './recipes.providers';
export type { RecipesFacadeMock, RecipesMockState } from './testing/recipes.facade.mock';

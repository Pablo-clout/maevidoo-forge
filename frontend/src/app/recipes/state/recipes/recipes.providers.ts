import { Provider } from '@angular/core';
import { RecipeImages } from './data/recipes.image';
import { RecipesRepository } from './data/recipes.repository';
import { RecipesFacade } from './facade/recipes.facade';
import { RecipesFacadeImpl } from './facade/recipes.facade.impl';
import { RecipesStore } from './store/recipes.store';
import { RecipesFacadeMock, RecipesMockState } from './testing/recipes.facade.mock';

// lifetime: route — provided by the `recipes` route (app.routes.ts), created when /recipes is first
// entered. The router keeps route injectors (no auto-cleanup configured), so the state then lives as
// long as the app; every screen reloads what it shows when it opens, so nothing stale is displayed.
export function provideRecipesDomain(): Provider[] {
  return [RecipesStore, RecipesRepository, RecipeImages, { provide: RecipesFacade, useClass: RecipesFacadeImpl }];
}

/**
 * The mock facade instead of the real one, with an optional initial state. A spec reaches it with
 * `TestBed.inject(RecipesFacade) as RecipesFacadeMock` (type exported by the domain's index).
 */
export function provideRecipesDomainMock(state: Partial<RecipesMockState> = {}): Provider[] {
  return [{ provide: RecipesFacade, useFactory: () => new RecipesFacadeMock(state) }];
}

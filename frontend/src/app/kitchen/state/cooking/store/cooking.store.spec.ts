import { TestBed } from '@angular/core/testing';
import { appError } from '@app/shared-state/core';
import { CookingStore } from './cooking.store';

describe('CookingStore', () => {
  const create = () => TestBed.configureTestingModule({ providers: [CookingStore] }).inject(CookingStore);
  const recipe = {
    id: 7,
    title: 'Crêpes',
    servings: 4,
    ingredients: [],
    steps: [{ text: 'Cuire.' }],
  };

  it('moves the recipe through its statuses, one at a time', () => {
    const store = create();
    expect(store.recipe().status).toBe('idle');
    store.start();
    expect(store.recipe()).toEqual({ status: 'loading', value: null, error: null });
    store.succeed(recipe);
    expect(store.openRecipe()).toEqual(recipe);
    store.start();
    expect(store.openRecipe()).toBeNull(); // another recipe opening never shows the previous one
    store.fail(appError(404, 'recipe_not_found'));
    expect(store.recipe()).toEqual({
      status: 'error',
      value: null,
      error: appError(404, 'recipe_not_found'),
    });
  });

  it('keeps the screen state, and reset forgets everything', () => {
    const store = create();
    expect(store.screenWake()).toBe('off');
    store.setScreenWake('held');
    store.succeed(recipe);
    expect(store.screenWake()).toBe('held');
    store.reset();
    expect(store.screenWake()).toBe('off');
    expect(store.recipe().status).toBe('idle');
  });
});

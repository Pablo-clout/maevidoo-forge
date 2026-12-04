import { TestBed } from '@angular/core/testing';
import { appError } from '@app/shared-state/core';
import { Composition } from '../model/composition.model';
import { CompositionStore } from './composition.store';

describe('CompositionStore', () => {
  const create = () => TestBed.configureTestingModule({ providers: [CompositionStore] }).inject(CompositionStore);
  const recipe = { id: 7, title: 'Crêpes', servings: 4, ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }] };
  const composition = { servings: 4, ingredients: [], estimated: false, uncounted: 0 } as unknown as Composition;

  it('opening a recipe forgets the previous one and its composition', () => {
    const store = create();
    store.startRecipe();
    store.succeedRecipe(recipe);
    store.succeedComposition(composition);
    store.succeedFoods([{ code: '1', name: 'Farine' }]);
    store.startRecipe();
    expect(store.recipe()).toEqual({ status: 'loading', value: null, error: null });
    expect(store.openRecipe()).toBeNull();
    expect(store.composition().status).toBe('idle');
    expect(store.shownComposition()).toBeNull();
    expect(store.foods().value).toEqual([]);
    store.failRecipe(appError(404, 'recipe_not_found'));
    expect(store.recipe()).toEqual({ status: 'error', value: null, error: appError(404, 'recipe_not_found') });
  });

  it('a new computation keeps the values shown until it ends; a failure keeps them too', () => {
    const store = create();
    store.succeedComposition(composition);
    store.startComposition();
    expect(store.composition().status).toBe('loading');
    expect(store.shownComposition()).toBe(composition);
    store.failComposition(appError(500));
    expect(store.composition().status).toBe('error');
    expect(store.shownComposition()).toBe(composition);
  });

  it('foods and choice move through their statuses; clear and reset forget them', () => {
    const store = create();
    store.startFoods();
    store.succeedFoods([{ code: '1', name: 'Farine' }]);
    store.startFoods();
    expect(store.foods()).toEqual({ status: 'loading', value: [{ code: '1', name: 'Farine' }], error: null });
    store.failFoods(appError(0));
    expect(store.foods().status).toBe('error');
    store.clearFoods();
    expect(store.foods()).toEqual({ status: 'idle', value: [], error: null });
    store.startChoice();
    store.failChoice(appError(500));
    expect(store.choice().error).toEqual(appError(500));
    store.startChoice();
    expect(store.choice().error).toBeNull();
    store.succeedChoice();
    expect(store.choice().status).toBe('success');
    store.clearChoice();
    expect(store.choice().status).toBe('idle');
    store.succeedRecipe(recipe);
    store.reset();
    expect(store.recipe().status).toBe('idle');
    expect(store.openRecipe()).toBeNull();
  });
});

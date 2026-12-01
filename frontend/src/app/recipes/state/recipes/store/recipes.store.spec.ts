import { TestBed } from '@angular/core/testing';
import { appError } from '@app/shared-state/core';
import { RecipesStore } from './recipes.store';

describe('RecipesStore', () => {
  const create = () => TestBed.configureTestingModule({ providers: [RecipesStore] }).inject(RecipesStore);
  const summary = (id: number) => ({ id, title: `R${id}`, servings: 2, editedAt: '' });

  it('moves the list through its statuses, one at a time', () => {
    const store = create();
    expect(store.list().status).toBe('idle');
    store.start('list');
    expect(store.list()).toEqual({ status: 'loading', value: [], error: null });
    store.succeed('list', [summary(1)]);
    expect(store.list()).toEqual({ status: 'success', value: [summary(1)], error: null });
    store.fail('list', appError(0));
    expect(store.list()).toEqual({ status: 'error', value: [summary(1)], error: appError(0) });
  });

  it('removes a recipe from the list and forgets the opened one', () => {
    const store = create();
    store.succeed('list', [summary(1), summary(2)]);
    store.removeDeLaList(1);
    expect(store.list().value).toEqual([summary(2)]);
    store.succeed('delete', null);
    store.forgetRecipe();
    expect(store.delete().status).toBe('idle');
    expect(store.recipeOuverte()).toBeNull();
  });
});

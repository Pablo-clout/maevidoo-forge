import { TestBed } from '@angular/core/testing';
import { appError } from '@app/shared-state/core';
import { RecipesStore } from './recipes.store';

describe('RecipesStore', () => {
  const create = () => TestBed.configureTestingModule({ providers: [RecipesStore] }).inject(RecipesStore);
  const summary = (id: number) => ({ id, title: `R${id}`, servings: 2, category: 'main' as const, tags: [], editedAt: '', coverPhotoId: null });

  it('moves the list through its statuses, one at a time', () => {
    const store = create();
    expect(store.list().status).toBe('idle');
    store.start('list');
    expect(store.list()).toEqual({ status: 'loading', value: { items: [], nextPage: null }, error: null });
    store.firstPage({ items: [summary(1)], page: 0, hasMore: true });
    expect(store.list()).toEqual({ status: 'success', value: { items: [summary(1)], nextPage: 1 }, error: null });
    store.fail('list', appError(0));
    expect(store.list()).toEqual({ status: 'error', value: { items: [summary(1)], nextPage: 1 }, error: appError(0) });
  });

  it('adds a next page at the end, without repeating a recipe already shown', () => {
    const store = create();
    store.firstPage({ items: [summary(1), summary(2)], page: 0, hasMore: true });
    store.start('more');
    store.nextPage({ items: [summary(2), summary(3)], page: 1, hasMore: false });
    expect(store.listItems()).toEqual([summary(1), summary(2), summary(3)]);
    expect(store.hasMore()).toBe(false);
    expect(store.more().status).toBe('success');
  });

  it('a new first page replaces the pages loaded and forgets a failed next page', () => {
    const store = create();
    store.firstPage({ items: [summary(1)], page: 0, hasMore: true });
    store.fail('more', appError(0));
    store.firstPage({ items: [summary(4)], page: 0, hasMore: false });
    expect(store.listItems()).toEqual([summary(4)]);
    expect(store.more().status).toBe('idle');
  });

  it('removes a recipe from the list and forgets the opened one', () => {
    const store = create();
    store.firstPage({ items: [summary(1), summary(2)], page: 0, hasMore: false });
    store.removeFromList(1);
    expect(store.listItems()).toEqual([summary(2)]);
    store.succeed('delete', null);
    store.forgetRecipe();
    expect(store.delete().status).toBe('idle');
    expect(store.openRecipe()).toBeNull();
  });

  it('photos: a change is loading with its kind; new photos reach the recipe opened and the cover of its line', () => {
    const store = create();
    const opened = {
      id: 1, title: 'R1', servings: 2, category: 'main' as const, ingredients: [], steps: [], tags: [], photos: [], version: 0, createdAt: '', editedAt: '',
    };
    store.firstPage({ items: [summary(1), summary(2)], page: 0, hasMore: false });
    store.succeed('recipe', opened);
    store.startPhoto('add');
    expect(store.photo()).toEqual({ status: 'loading', value: 'add', error: null });
    store.setPhotos(1, [{ id: 9 }, { id: 4 }]);
    expect(store.openRecipe()?.photos).toEqual([{ id: 9 }, { id: 4 }]);
    expect(store.listItems().map((r) => r.coverPhotoId)).toEqual([9, null]);
    store.setPhotos(2, [{ id: 3 }]);
    expect(store.openRecipe()?.photos).toEqual([{ id: 9 }, { id: 4 }]);
    expect(store.listItems().map((r) => r.coverPhotoId)).toEqual([9, 3]);
    store.setPhotos(1, []);
    expect(store.listItems()[0].coverPhotoId).toBeNull();
    store.fail('photo', appError(0));
    expect(store.photo()).toMatchObject({ status: 'error', value: 'add' });
    store.forgetRecipe();
    expect(store.photo()).toEqual({ status: 'idle', value: null, error: null });
  });
});

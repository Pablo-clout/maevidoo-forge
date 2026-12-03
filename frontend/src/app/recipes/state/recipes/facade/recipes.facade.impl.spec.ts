import { TestBed } from '@angular/core/testing';
import { AppError, appError } from '@app/shared-state/core';
import { RecipesRepository } from '../data/recipes.repository';
import { Recipe, RecipeInput, RecipePage } from '../model/recipes.model';
import { RecipesStore } from '../store/recipes.store';
import { ListPage, RecipesFacade } from './recipes.facade';
import { RecipesFacadeImpl } from './recipes.facade.impl';

const recipe: Recipe = {
  id: 7, title: 'Crêpes', servings: 4, category: 'dessert', version: 0, createdAt: '', editedAt: '',
  ingredients: [{ quantity: 200, unit: 'g', name: 'farine' }], steps: [{ text: 'Mélanger.' }], tags: [],
};
const input: RecipeInput = {
  title: 'Crêpes', servings: 4, category: 'dessert', ingredients: recipe.ingredients, steps: recipe.steps, tags: [],
};

/** A page of the list holding recipes with these ids. */
const page = (number: number, hasMore: boolean, ...ids: number[]): RecipePage => ({
  items: ids.map((id) => ({ id, title: `R${id}`, servings: 4, category: 'main' as const, tags: [], editedAt: '' })),
  page: number,
  hasMore,
});

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: AppError) => void;
  const promise = new Promise<T>((ok, ko) => ((resolve = ok), (reject = ko)));
  return { promise, resolve, reject };
}

describe('RecipesFacadeImpl', () => {
  let repository: { [K in keyof RecipesRepository]: ReturnType<typeof vi.fn> };
  let facade: RecipesFacade;

  beforeEach(() => {
    repository = { list: vi.fn(), tags: vi.fn(), read: vi.fn(), create: vi.fn(), edit: vi.fn(), delete: vi.fn() };
    TestBed.configureTestingModule({
      providers: [RecipesStore, { provide: RecipesRepository, useValue: repository }, { provide: RecipesFacade, useClass: RecipesFacadeImpl }],
    });
    facade = TestBed.inject(RecipesFacade);
  });

  it('load: loading, then the first page in the API order', async () => {
    const d = deferred<RecipePage>();
    repository.list.mockReturnValue(d.promise);
    facade.load();
    expect(repository.list.mock.calls[0][0]).toBe(0);
    expect(facade.statusList()).toBe('loading');
    d.resolve(page(0, false, 2, 1));
    await d.promise;
    expect(facade.statusList()).toBe('success');
    expect(facade.list().map((r) => r.id)).toEqual([2, 1]);
    expect(facade.hasMore()).toBe(false);
  });

  it('load with a filter: kept for the next pages; suggestTags reads the tags holding the text', async () => {
    const filter = { query: 'tarte', category: 'dessert' as const, tags: ['été'] };
    repository.list.mockResolvedValue(page(0, true, 1));
    facade.load(ListPage.First, filter);
    expect(facade.filter()).toEqual(filter);
    expect(repository.list.mock.calls[0].slice(0, 2)).toEqual([0, filter]);
    await Promise.resolve();
    await Promise.resolve();
    facade.load(ListPage.Next);
    expect(repository.list.mock.calls[1].slice(0, 2)).toEqual([1, filter]);

    repository.tags.mockResolvedValue([{ name: 'été', recipes: 1 }]);
    facade.suggestTags('et');
    expect(repository.tags.mock.calls[0][0]).toBe('et');
    await vi.waitFor(() => expect(facade.tagSuggestions()).toEqual([{ name: 'été', recipes: 1 }]));

    repository.tags.mockRejectedValue({ status: 0, code: null, fields: [] });
    facade.suggestTags('x');
    await vi.waitFor(() => expect(facade.tagSuggestions()).toEqual([]));
  });

  it('load: an error, and the latest request wins', async () => {
    const first = deferred<RecipePage>();
    const second = deferred<RecipePage>();
    repository.list.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    facade.load();
    facade.load();
    expect((repository.list.mock.calls[0][2] as AbortSignal).aborted).toBe(true);
    second.reject(appError(0));
    first.resolve(page(0, false, 1));
    await Promise.allSettled([first.promise, second.promise]);
    expect(facade.statusList()).toBe('error');
    expect(facade.list()).toEqual([]);
  });

  it('load next: asks for the following page and adds it at the end, until none is left', async () => {
    repository.list.mockResolvedValueOnce(page(0, true, 1, 2));
    facade.load();
    await vi.waitFor(() => expect(facade.hasMore()).toBe(true));

    const d = deferred<RecipePage>();
    repository.list.mockReturnValueOnce(d.promise);
    facade.load(ListPage.Next);
    facade.load(ListPage.Next); // ignored: the page is already on its way
    expect(repository.list).toHaveBeenCalledTimes(2);
    expect(repository.list.mock.calls[1][0]).toBe(1);
    expect(facade.statusMore()).toBe('loading');
    expect(facade.statusList()).toBe('success');
    d.resolve(page(1, false, 3));
    await d.promise;
    expect(facade.list().map((r) => r.id)).toEqual([1, 2, 3]);
    expect(facade.statusMore()).toBe('success');
    expect(facade.hasMore()).toBe(false);

    facade.load(ListPage.Next); // none left
    expect(repository.list).toHaveBeenCalledTimes(2);
  });

  it('load next: a failure keeps the recipes shown; loading the first page again drops it', async () => {
    repository.list.mockResolvedValueOnce(page(0, true, 1));
    facade.load();
    await vi.waitFor(() => expect(facade.hasMore()).toBe(true));
    repository.list.mockRejectedValueOnce(appError(0));
    facade.load(ListPage.Next);
    await vi.waitFor(() => expect(facade.statusMore()).toBe('error'));
    expect(facade.list().map((r) => r.id)).toEqual([1]);
    expect(facade.statusList()).toBe('success');

    const late = deferred<RecipePage>();
    repository.list.mockReturnValueOnce(late.promise).mockResolvedValueOnce(page(0, false, 5));
    facade.load(ListPage.Next);
    facade.load();
    expect((repository.list.mock.calls[2][2] as AbortSignal).aborted).toBe(true);
    late.resolve(page(1, false, 9));
    await vi.waitFor(() => expect(facade.list().map((r) => r.id)).toEqual([5]));
    expect(facade.statusMore()).toBe('idle');
  });

  it('select: the recipe, a 404, and a non-numeric id without a request', async () => {
    repository.read.mockResolvedValueOnce(recipe);
    facade.select(7);
    await vi.waitFor(() => expect(facade.statusRecipe()).toBe('success'));
    expect(facade.recipe()).toEqual(recipe);

    repository.read.mockRejectedValueOnce(appError(404, 'recipe_not_found'));
    facade.select(8);
    expect(facade.recipe()).toBeNull();
    await vi.waitFor(() => expect(facade.statusRecipe()).toBe('error'));
    expect(facade.errorRecipe()?.status).toBe(404);

    facade.select(Number.NaN);
    expect(facade.errorRecipe()?.status).toBe(404);
    expect(repository.read).toHaveBeenCalledTimes(2);
  });

  it('save: POST without target, PUT with the version read; one request while one runs', async () => {
    const d = deferred<Recipe>();
    repository.create.mockReturnValue(d.promise);
    const first = facade.save(input);
    expect(await facade.save(input)).toBeNull();
    expect(repository.create).toHaveBeenCalledTimes(1);
    d.resolve(recipe);
    expect(await first).toEqual(recipe);
    expect(facade.statusSave()).toBe('success');

    repository.edit.mockResolvedValue({ ...recipe, version: 1 });
    await facade.save(input, { id: 7, version: 0 });
    expect(repository.edit).toHaveBeenCalledWith(7, input, 0);
  });

  it('save: a failure keeps the error (409)', async () => {
    repository.edit.mockRejectedValue(appError(409, 'stale_version'));
    expect(await facade.save(input, { id: 7, version: 0 })).toBeNull();
    expect(facade.statusSave()).toBe('error');
    expect(facade.errorSave()?.status).toBe(409);
  });

  it('remove: 204 and 404 both mean gone; 500 is a failure; one request while one runs', async () => {
    repository.list.mockResolvedValue(page(0, false, 7));
    facade.load();
    await vi.waitFor(() => expect(facade.list()).toHaveLength(1));

    const d = deferred<void>();
    repository.delete.mockReturnValueOnce(d.promise);
    const first = facade.remove(7);
    expect(await facade.remove(7)).toBe(false);
    d.resolve();
    expect(await first).toBe(true);
    expect(facade.list()).toEqual([]);
    expect(repository.delete).toHaveBeenCalledTimes(1);

    repository.delete.mockRejectedValueOnce(appError(404, 'recipe_not_found'));
    expect(await facade.remove(8)).toBe(true);

    repository.delete.mockRejectedValueOnce(appError(500, 'internal_error'));
    expect(await facade.remove(9)).toBe(false);
    expect(facade.statusDelete()).toBe('error');
  });

  it('a screen opening abandons a save still running: its outcome is ignored and blocks nothing', async () => {
    const previous = deferred<Recipe>();
    repository.create.mockReturnValueOnce(previous.promise).mockResolvedValueOnce({ ...recipe, id: 8 });
    const first = facade.save(input);
    facade.reset();
    expect(await facade.save(input)).toEqual({ ...recipe, id: 8 });
    previous.resolve(recipe);
    expect(await first).toBeNull();
    expect(facade.recipe()?.id).toBe(8);
    expect(repository.create).toHaveBeenCalledTimes(2);
  });

  it('a removal finishing after another recipe was opened leaves that screen alone', async () => {
    const d = deferred<void>();
    repository.delete.mockReturnValueOnce(d.promise);
    repository.read.mockResolvedValue({ ...recipe, id: 9 });
    const deleting = facade.remove(7);
    facade.select(9);
    d.resolve();
    expect(await deleting).toBe(false);
    expect(facade.statusDelete()).toBe('idle');
  });
});

import { TestBed } from '@angular/core/testing';
import { AppError, appError } from '@app/shared-state/core';
import { RecipesRepository } from '../data/recipes.repository';
import { Recipe, RecipeInput } from '../model/recipes.model';
import { RecipesStore } from '../store/recipes.store';
import { RecipesFacade } from './recipes.facade';
import { RecipesFacadeImpl } from './recipes.facade.impl';

const recipe: Recipe = {
  id: 7, title: 'Crêpes', servings: 4, version: 0, createdAt: '', editedAt: '',
  ingredients: [{ quantity: 200, unit: 'g', name: 'farine' }], steps: [{ text: 'Mélanger.' }],
};
const input: RecipeInput = { title: 'Crêpes', servings: 4, ingredients: recipe.ingredients, steps: recipe.steps };

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let rejeter!: (e: AppError) => void;
  const promesse = new Promise<T>((ok, ko) => ((resolve = ok), (rejeter = ko)));
  return { promesse, resolve, rejeter };
}

describe('RecipesFacadeImpl', () => {
  let repository: { [K in keyof RecipesRepository]: ReturnType<typeof vi.fn> };
  let facade: RecipesFacade;

  beforeEach(() => {
    repository = { list: vi.fn(), read: vi.fn(), create: vi.fn(), edit: vi.fn(), delete: vi.fn() };
    TestBed.configureTestingModule({
      providers: [RecipesStore, { provide: RecipesRepository, useValue: repository }, { provide: RecipesFacade, useClass: RecipesFacadeImpl }],
    });
    facade = TestBed.inject(RecipesFacade);
  });

  it('load: loading, then the list in the API order', async () => {
    const d = deferred<unknown[]>();
    repository.list.mockReturnValue(d.promesse);
    facade.load();
    expect(facade.statusList()).toBe('loading');
    d.resolve([{ id: 2, title: 'B', servings: 1, editedAt: '' }, { id: 1, title: 'A', servings: 4, editedAt: '' }]);
    await d.promesse;
    expect(facade.statusList()).toBe('success');
    expect(facade.list().map((r) => r.id)).toEqual([2, 1]);
  });

  it('load: an error, and the latest request wins', async () => {
    const first = deferred<unknown[]>();
    const seconde = deferred<unknown[]>();
    repository.list.mockReturnValueOnce(first.promesse).mockReturnValueOnce(seconde.promesse);
    facade.load();
    facade.load();
    expect((repository.list.mock.calls[0][0] as AbortSignal).aborted).toBe(true);
    seconde.rejeter(appError(0));
    first.resolve([{ id: 1, title: 'A', servings: 4, editedAt: '' }]);
    await Promise.allSettled([first.promesse, seconde.promesse]);
    expect(facade.statusList()).toBe('error');
    expect(facade.list()).toEqual([]);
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
    repository.create.mockReturnValue(d.promesse);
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
    repository.list.mockResolvedValue([{ id: 7, title: 'A', servings: 4, editedAt: '' }]);
    facade.load();
    await vi.waitFor(() => expect(facade.list()).toHaveLength(1));

    const d = deferred<void>();
    repository.delete.mockReturnValueOnce(d.promesse);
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
    repository.create.mockReturnValueOnce(previous.promesse).mockResolvedValueOnce({ ...recipe, id: 8 });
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
    repository.delete.mockReturnValueOnce(d.promesse);
    repository.read.mockResolvedValue({ ...recipe, id: 9 });
    const deleting = facade.remove(7);
    facade.select(9);
    d.resolve();
    expect(await deleting).toBe(false);
    expect(facade.statusDelete()).toBe('idle');
  });
});

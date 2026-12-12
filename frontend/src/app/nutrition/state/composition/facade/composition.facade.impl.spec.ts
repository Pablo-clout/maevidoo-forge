import { TestBed } from '@angular/core/testing';
import { AppError, appError } from '@app/shared-state/core';
import { CompositionRepository } from '../data/composition.repository';
import { Composition, Food, NutritionRecipe } from '../model/composition.model';
import { CompositionStore } from '../store/composition.store';
import { CompositionFacade } from './composition.facade';
import { CompositionFacadeImpl } from './composition.facade.impl';

const recipe = (id: number, over: Partial<NutritionRecipe> = {}): NutritionRecipe => ({
  id,
  title: `R${id}`,
  servings: 4,
  ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }],
  ...over,
});
const composition = (uncounted = 0) => ({ servings: 4, ingredients: [], estimated: false, uncounted }) as unknown as Composition;

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: AppError) => void;
  const promise = new Promise<T>((ok, ko) => ((resolve = ok), (reject = ko)));
  return { promise, resolve, reject };
}

describe('CompositionFacadeImpl', () => {
  let repository: Record<'read' | 'compose' | 'searchFoods' | 'choose' | 'forget', ReturnType<typeof vi.fn>>;
  let facade: CompositionFacade;

  beforeEach(() => {
    repository = { read: vi.fn(), compose: vi.fn(), searchFoods: vi.fn(), choose: vi.fn(), forget: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        CompositionStore,
        { provide: CompositionRepository, useValue: repository },
        { provide: CompositionFacade, useClass: CompositionFacadeImpl },
      ],
    });
    facade = TestBed.inject(CompositionFacade);
  });

  // AC-2
  it('select: reads the recipe, then computes its composition with its servings and ingredients', async () => {
    const read = deferred<NutritionRecipe>();
    const composed = deferred<Composition>();
    repository.read.mockReturnValue(read.promise);
    repository.compose.mockReturnValue(composed.promise);
    facade.select(7);
    expect(repository.read.mock.calls[0][0]).toBe(7);
    expect(facade.statusRecipe()).toBe('loading');
    read.resolve(recipe(7));
    await vi.waitFor(() => expect(facade.statusComposition()).toBe('loading'));
    expect(facade.recipe()?.title).toBe('R7');
    expect(repository.compose.mock.calls[0].slice(0, 2)).toEqual([4, [{ quantity: 250, unit: 'g', name: 'farine' }]]);
    composed.resolve(composition());
    await vi.waitFor(() => expect(facade.statusComposition()).toBe('success'));
    expect(facade.composition()).toEqual(composition());
  });

  // AC-5
  it('select: a recipe without an ingredient computes nothing; a missing id is not found without a request', async () => {
    repository.read.mockResolvedValue(recipe(7, { ingredients: [] }));
    facade.select(7);
    await vi.waitFor(() => expect(facade.statusRecipe()).toBe('success'));
    expect(repository.compose).not.toHaveBeenCalled();
    expect(facade.statusComposition()).toBe('idle');
    facade.select(Number.NaN);
    expect(repository.read).toHaveBeenCalledTimes(1);
    expect(facade.errorRecipe()).toEqual(appError(404, 'recipe_not_found'));
  });

  // AC-5
  it('a failed read or computation keeps its error; load() computes again and keeps the values shown meanwhile', async () => {
    repository.read.mockRejectedValueOnce(appError(500));
    facade.select(7);
    await vi.waitFor(() => expect(facade.statusRecipe()).toBe('error'));
    expect(facade.errorRecipe()).toEqual(appError(500));

    repository.read.mockResolvedValue(recipe(7));
    repository.compose.mockResolvedValueOnce(composition(1)).mockRejectedValueOnce(appError(0));
    facade.select(7);
    await vi.waitFor(() => expect(facade.statusComposition()).toBe('success'));
    facade.load();
    expect(facade.statusComposition()).toBe('loading');
    expect(facade.composition()).toEqual(composition(1));
    await vi.waitFor(() => expect(facade.statusComposition()).toBe('error'));
    expect(facade.errorComposition()).toEqual(appError(0));
    expect(facade.composition()).toEqual(composition(1)); // nothing lost
  });

  it('select twice: the latest wins, the first answer is dropped', async () => {
    const first = deferred<NutritionRecipe>();
    repository.read.mockReturnValueOnce(first.promise).mockResolvedValueOnce(recipe(2));
    repository.compose.mockResolvedValue(composition());
    facade.select(1);
    facade.select(2);
    await vi.waitFor(() => expect(facade.recipe()?.id).toBe(2));
    first.resolve(recipe(1));
    await first.promise;
    expect(facade.recipe()?.id).toBe(2);
    expect(repository.compose).toHaveBeenCalledTimes(1);
  });

  // AC-4
  it('search: cleaned text, latest wins; a blank text clears the foods without a request', async () => {
    const first = deferred<Food[]>();
    repository.searchFoods.mockReturnValueOnce(first.promise).mockResolvedValueOnce([{ code: '2', name: 'Lait' }]);
    facade.search(' farine  de blé ');
    expect(repository.searchFoods.mock.calls[0][0]).toBe('farine de blé');
    expect(facade.statusFoods()).toBe('loading');
    facade.search('lait');
    await vi.waitFor(() => expect(facade.statusFoods()).toBe('success'));
    first.resolve([{ code: '1', name: 'Farine' }]);
    await first.promise;
    expect(facade.foods()).toEqual([{ code: '2', name: 'Lait' }]);
    facade.search('   ');
    expect(repository.searchFoods).toHaveBeenCalledTimes(2);
    expect(facade.foods()).toEqual([]);
    expect(facade.statusFoods()).toBe('idle');
    repository.searchFoods.mockRejectedValueOnce(appError(500));
    facade.search('sel');
    await vi.waitFor(() => expect(facade.statusFoods()).toBe('error'));
  });

  // nutrition/T04 mend N3: a typed text the API would refuse (`required`) is not sent; the picker asks for a name
  it('search: a text with no word outside its brackets is not sent and clears the foods', () => {
    for (const typed of ['(T45)', '-', '()', '🍓', ' ( facultatif ) ', '\u0301']) {
      facade.search(typed);
      expect(facade.statusFoods()).toBe('idle');
      expect(facade.foods()).toEqual([]);
    }
    expect(repository.searchFoods).not.toHaveBeenCalled();
    repository.searchFoods.mockResolvedValueOnce([]);
    facade.search('farine (T45)');
    expect(repository.searchFoods.mock.calls[0][0]).toBe('farine (T45)');
  });

  // AC-4
  it('save: keeps the choice, then computes again; remove does the same with DELETE', async () => {
    repository.read.mockResolvedValue(recipe(7));
    repository.compose.mockResolvedValue(composition());
    facade.select(7);
    await vi.waitFor(() => expect(facade.statusComposition()).toBe('success'));
    const kept = deferred<void>();
    repository.choose.mockReturnValue(kept.promise);
    const saving = facade.save({ ingredient: 'farine', foodCode: '9410' });
    expect(facade.statusChoice()).toBe('loading');
    expect(await facade.save({ ingredient: 'farine', foodCode: '1' })).toBe(false); // one at a time
    kept.resolve();
    expect(await saving).toBe(true);
    expect(repository.choose).toHaveBeenCalledTimes(1);
    expect(repository.choose).toHaveBeenCalledWith({ ingredient: 'farine', foodCode: '9410' });
    expect(facade.statusChoice()).toBe('success');
    expect(repository.compose).toHaveBeenCalledTimes(2);

    repository.forget.mockResolvedValue(undefined);
    expect(await facade.remove('farine')).toBe(true);
    expect(repository.forget).toHaveBeenCalledWith('farine');
    expect(repository.compose).toHaveBeenCalledTimes(3);
  });

  // AC-5
  it('save or remove failing: false, its error kept, nothing computed again', async () => {
    repository.read.mockResolvedValue(recipe(7));
    repository.compose.mockResolvedValue(composition());
    facade.select(7);
    await vi.waitFor(() => expect(facade.statusComposition()).toBe('success'));
    repository.choose.mockRejectedValue(appError(500));
    expect(await facade.save({ ingredient: 'farine', foodCode: '9410' })).toBe(false);
    expect(facade.statusChoice()).toBe('error');
    repository.forget.mockRejectedValue(appError(0));
    expect(await facade.remove('farine')).toBe(false);
    expect(repository.compose).toHaveBeenCalledTimes(1);
    expect(facade.composition()).toEqual(composition());
  });

  it('reset: forgets everything and drops the answers in flight', async () => {
    const read = deferred<NutritionRecipe>();
    repository.read.mockReturnValue(read.promise);
    facade.select(7);
    facade.reset();
    read.resolve(recipe(7));
    await read.promise;
    expect(facade.recipe()).toBeNull();
    expect(facade.statusRecipe()).toBe('idle');
    expect(repository.compose).not.toHaveBeenCalled();
  });
});

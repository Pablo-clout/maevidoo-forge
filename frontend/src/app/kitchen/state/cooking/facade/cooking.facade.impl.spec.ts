import { TestBed } from '@angular/core/testing';
import { AppError, appError } from '@app/shared-state/core';
import { CookingRepository } from '../data/cooking.repository';
import { ScreenWakeLock } from '../data/screen-wake';
import { CookingRecipe, ScreenWake } from '../model/cooking.model';
import { CookingStore } from '../store/cooking.store';
import { CookingFacade } from './cooking.facade';
import { CookingFacadeImpl } from './cooking.facade.impl';

const recipe = (id: number): CookingRecipe => ({
  id,
  title: `R${id}`,
  servings: 4,
  ingredients: [],
  steps: [{ text: 'Cuire.' }],
});

/** A promise the test settles by hand. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: AppError) => void;
  const promise = new Promise<T>((ok, ko) => ((resolve = ok), (reject = ko)));
  return { promise, resolve, reject };
}

describe('CookingFacadeImpl', () => {
  let repository: { read: ReturnType<typeof vi.fn> };
  let screen: { hold: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };
  let facade: CookingFacade;

  beforeEach(() => {
    repository = { read: vi.fn() };
    screen = { hold: vi.fn(), release: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        CookingStore,
        { provide: CookingRepository, useValue: repository },
        { provide: ScreenWakeLock, useValue: screen },
        { provide: CookingFacade, useClass: CookingFacadeImpl },
      ],
    });
    facade = TestBed.inject(CookingFacade);
  });

  it('select: loading, then the recipe; keeps the screen on and reports its state', async () => {
    const d = deferred<CookingRecipe>();
    repository.read.mockReturnValue(d.promise);
    facade.select(7);
    expect(repository.read.mock.calls[0][0]).toBe(7);
    expect(facade.statusRecipe()).toBe('loading');
    expect(screen.hold).not.toHaveBeenCalled(); // not over the loading screen
    d.resolve(recipe(7));
    await d.promise;
    expect(facade.statusRecipe()).toBe('success');
    expect(facade.recipe()?.title).toBe('R7');
    expect(screen.hold).toHaveBeenCalledTimes(1);
    screen.hold.mock.calls[0][0](ScreenWake.Unavailable);
    expect(facade.screenWake()).toBe('unavailable');
  });

  it('select: a failure keeps its error; an id that is not a whole number is not found, without a request', async () => {
    repository.read.mockRejectedValue(appError(500));
    facade.select(7);
    await vi.waitFor(() => expect(facade.statusRecipe()).toBe('error'));
    expect(facade.errorRecipe()).toEqual(appError(500));
    facade.select(Number.NaN);
    expect(repository.read).toHaveBeenCalledTimes(1);
    expect(facade.errorRecipe()).toEqual(appError(404, 'recipe_not_found'));
    expect(screen.hold).not.toHaveBeenCalled(); // never over an error or missing screen
    expect(screen.release).toHaveBeenCalledTimes(2); // each select lets go of a lock held before
  });

  it('select twice: the latest wins, the first answer is dropped', async () => {
    const first = deferred<CookingRecipe>();
    const second = deferred<CookingRecipe>();
    repository.read.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    facade.select(1);
    facade.select(2);
    second.resolve(recipe(2));
    await second.promise;
    first.resolve(recipe(1));
    await first.promise;
    expect(facade.recipe()?.id).toBe(2);
  });

  it('reset: forgets the recipe, drops a read in flight, lets the screen sleep', async () => {
    const d = deferred<CookingRecipe>();
    repository.read.mockReturnValue(d.promise);
    facade.select(7);
    screen.release.mockClear();
    facade.reset();
    expect(screen.release).toHaveBeenCalledTimes(1);
    d.resolve(recipe(7));
    await d.promise;
    expect(facade.recipe()).toBeNull();
    expect(facade.statusRecipe()).toBe('idle');
    expect(facade.screenWake()).toBe('off');
  });
});

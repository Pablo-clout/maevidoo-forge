import { TestBed } from '@angular/core/testing';
import { AppError, appError } from '@app/shared-state/core';
import { RecipeImages } from '../data/recipes.image';
import { RecipesRepository } from '../data/recipes.repository';
import { Recipe, RecipeInput, RecipePage, RecipeReading } from '../model/recipes.model';
import { RecipesStore } from '../store/recipes.store';
import { ListPage, RecipesFacade } from './recipes.facade';
import { RecipesFacadeImpl } from './recipes.facade.impl';

const recipe: Recipe = {
  id: 7, title: 'Crêpes', servings: 4, category: 'dessert', version: 0, createdAt: '', editedAt: '', photos: [],
  ingredients: [{ quantity: 200, unit: 'g', name: 'farine' }], steps: [{ text: 'Mélanger.' }], tags: [],
};
const input: RecipeInput = {
  title: 'Crêpes', servings: 4, category: 'dessert', ingredients: recipe.ingredients, steps: recipe.steps, tags: [],
};

/** A page of the list holding recipes with these ids. */
const page = (number: number, hasMore: boolean, ...ids: number[]): RecipePage => ({
  items: ids.map((id) => ({ id, title: `R${id}`, servings: 4, category: 'main' as const, tags: [], editedAt: '', coverPhotoId: null })),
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
  let images: { prepare: ReturnType<typeof vi.fn> };
  let keys = 0;

  beforeEach(() => {
    keys = 0;
    repository = {
      list: vi.fn(), tags: vi.fn(), read: vi.fn(), create: vi.fn(), edit: vi.fn(), delete: vi.fn(),
      addPhoto: vi.fn(), coverPhoto: vi.fn(), deletePhoto: vi.fn(), readPhoto: vi.fn(),
      creationKey: vi.fn(() => `key-${++keys}`),
    };
    images = { prepare: vi.fn(async () => new Blob(['jpeg'], { type: 'image/jpeg' })) };
    TestBed.configureTestingModule({
      providers: [
        RecipesStore,
        { provide: RecipesRepository, useValue: repository },
        { provide: RecipeImages, useValue: images },
        { provide: RecipesFacade, useClass: RecipesFacadeImpl },
      ],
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

  describe('the Idempotency-Key of a creation (recipes/T05 AC-1)', () => {
    const keySent = (call: number) => repository.create.mock.calls[call][1];

    it('a retry of the same input after a lost answer sends the same key; a success forgets it', async () => {
      repository.create.mockRejectedValueOnce(appError(0)).mockResolvedValueOnce(recipe).mockResolvedValueOnce(recipe);
      expect(await facade.save(input)).toBeNull();
      expect(facade.errorSave()?.status).toBe(0);
      expect(await facade.save(input)).toEqual(recipe);
      expect(keySent(1)).toBe(keySent(0));
      await facade.save(input);
      expect(keySent(2)).not.toBe(keySent(0));
    });

    it('after a server error too (500, the dev proxy\'s 502/504, an answer the app could not read)', async () => {
      repository.create
        .mockRejectedValueOnce(appError(500, 'internal_error'))
        .mockRejectedValueOnce(appError(504))
        .mockRejectedValueOnce(appError(500, 'malformed_answer'))
        .mockResolvedValueOnce(recipe);
      await facade.save(input);
      await facade.save(input);
      await facade.save(input);
      await facade.save(input);
      expect(new Set(repository.create.mock.calls.map((c) => c[1])).size).toBe(1);
    });

    it('a refusal (4xx) created nothing: the next save draws a new key', async () => {
      repository.create.mockRejectedValueOnce(appError(400, 'invalid_input', [{ field: 'title', code: 'required' }])).mockResolvedValueOnce(recipe);
      await facade.save(input);
      await facade.save(input);
      expect(keySent(1)).not.toBe(keySent(0));
    });

    it('another input, or a new screen, draws a new key', async () => {
      repository.create.mockRejectedValue(appError(0));
      await facade.save(input);
      await facade.save({ ...input, title: 'Crêpes fines' });
      expect(keySent(1)).not.toBe(keySent(0));
      facade.reset();
      await facade.save({ ...input, title: 'Crêpes fines' });
      expect(keySent(2)).not.toBe(keySent(1));
    });
  });

  it('save: an error that is not an AppError reads as unanswered, never breaks the screen (AC-9)', async () => {
    repository.create.mockRejectedValueOnce(new TypeError('x is undefined'));
    expect(await facade.save(input)).toBeNull();
    expect(facade.errorSave()).toEqual({ status: 0, code: null, fields: [] });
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

  describe('photos of the recipe opened', () => {
    /** Opens recipe 7 with these photos and waits until it is loaded. */
    async function opened(...ids: number[]) {
      repository.read.mockResolvedValue({ ...recipe, photos: ids.map((id) => ({ id })) });
      facade.select(7);
      await vi.waitFor(() => expect(facade.statusRecipe()).toBe('success'));
    }
    const ids = () => facade.recipe()?.photos.map((p) => p.id);

    it('savePhoto: redraws the picture, sends it, and the recipe takes the photos answered', async () => {
      await opened();
      const picked = new Blob(['big'], { type: 'image/jpeg' });
      const sent = new Blob(['small'], { type: 'image/jpeg' });
      images.prepare.mockResolvedValue(sent);
      const d = deferred<{ id: number }[]>();
      repository.addPhoto.mockReturnValue(d.promise);
      const adding = facade.savePhoto(picked);
      await vi.waitFor(() => expect(repository.addPhoto).toHaveBeenCalledWith(7, sent));
      expect(images.prepare).toHaveBeenCalledWith(picked);
      expect(facade.statusPhoto()).toBe('loading');
      expect(facade.photoChange()).toBe('add');
      d.resolve([{ id: 31 }]);
      expect(await adding).toBe(true);
      expect(ids()).toEqual([31]);
      expect(facade.statusPhoto()).toBe('success');
      expect(facade.failurePhoto()).toBeNull();
    });

    it('savePhoto: a double choice while one is sending sends once', async () => {
      await opened();
      const d = deferred<{ id: number }[]>();
      repository.addPhoto.mockReturnValue(d.promise);
      const first = facade.savePhoto(new Blob(['a']));
      expect(await facade.savePhoto(new Blob(['b']))).toBe(false);
      await vi.waitFor(() => expect(repository.addPhoto).toHaveBeenCalledTimes(1));
      expect(images.prepare).toHaveBeenCalledTimes(1);
      d.resolve([{ id: 1 }]);
      expect(await first).toBe(true);
      repository.addPhoto.mockResolvedValue([{ id: 1 }, { id: 2 }]);
      expect(await facade.savePhoto(new Blob(['c']))).toBe(true);
      expect(ids()).toEqual([1, 2]);
    });

    it('savePhoto: a picture refused before sending is never sent, and says why', async () => {
      await opened(4);
      for (const [refusal, failure] of [['unreadable', 'unreadable'], ['format', 'format'], ['too_long', 'tooLarge']] as const) {
        images.prepare.mockResolvedValueOnce(refusal);
        expect(await facade.savePhoto(new Blob(['x']))).toBe(false);
        expect(facade.failurePhoto()).toBe(failure);
      }
      expect(repository.addPhoto).not.toHaveBeenCalled();
      expect(ids()).toEqual([4]);
    });

    it('savePhoto: a picture the browser fails on unexpectedly is said unreadable, never breaks the card (AC-9)', async () => {
      await opened(4);
      images.prepare.mockRejectedValueOnce(new DOMException('canvas failed'));
      expect(await facade.savePhoto(new Blob(['x']))).toBe(false);
      expect(facade.failurePhoto()).toBe('unreadable');
      repository.coverPhoto.mockRejectedValueOnce(new TypeError('photos is undefined'));
      expect(await facade.selectCover(4)).toBe(false);
      expect(facade.failurePhoto()).toBe('network');
      expect(repository.addPhoto).not.toHaveBeenCalled();
    });

    it('savePhoto: each refusal of the API has its failure; the photos stay as they were; trying again works', async () => {
      await opened(4);
      const cases: [AppError, string][] = [
        [appError(400, 'invalid_input', [{ field: 'file', code: 'format' }]), 'format'],
        [appError(400, 'invalid_input', [{ field: 'file', code: 'too_long' }]), 'tooLarge'],
        [appError(400, 'invalid_input', [{ field: 'photos', code: 'list_too_long' }]), 'full'],
        [appError(404, 'recipe_not_found'), 'recipeMissing'],
        [appError(0), 'network'],
        [appError(500, 'internal_error'), 'server'],
      ];
      for (const [error, failure] of cases) {
        repository.addPhoto.mockRejectedValueOnce(error);
        expect(await facade.savePhoto(new Blob(['x']))).toBe(false);
        expect(facade.statusPhoto()).toBe('error');
        expect(facade.failurePhoto()).toBe(failure);
        expect(ids()).toEqual([4]);
      }
      repository.addPhoto.mockResolvedValue([{ id: 4 }, { id: 5 }]);
      expect(await facade.savePhoto(new Blob(['x']))).toBe(true);
      expect(facade.failurePhoto()).toBeNull();
    });

    it('an add failed on the network: the photos are read again; one more than before → it was saved, no retry needed', async () => {
      await opened(4);
      repository.addPhoto.mockRejectedValue(appError(0));
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 4 }, { id: 9 }] });
      expect(await facade.savePhoto(new Blob(['x']))).toBe(true);
      expect(repository.read).toHaveBeenCalledTimes(2); // the opening, then the re-read
      expect(ids()).toEqual([4, 9]);
      expect(facade.statusPhoto()).toBe('success');
      expect(facade.failurePhoto()).toBeNull();
    });

    it('an add failed (server, or 10 photos from another device): the card takes the photos as they are, the failure stays', async () => {
      await opened(3, 4); // 4 is then deleted from another device
      repository.addPhoto.mockRejectedValue(appError(500, 'internal_error'));
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 3 }] });
      expect(await facade.savePhoto(new Blob(['x']))).toBe(false);
      expect(ids()).toEqual([3]);
      expect(facade.failurePhoto()).toBe('server');

      const ten = Array.from({ length: 10 }, (_, i) => ({ id: i + 1 }));
      repository.addPhoto.mockRejectedValue(appError(400, 'invalid_input', [{ field: 'photos', code: 'list_too_long' }]));
      repository.read.mockResolvedValue({ ...recipe, photos: ten });
      expect(await facade.savePhoto(new Blob(['x']))).toBe(false);
      expect(ids()).toHaveLength(10);
      expect(facade.failurePhoto()).toBe('full');

      // a refusal of the picture itself says nothing about the other photos: no re-read
      repository.read.mockClear();
      repository.addPhoto.mockRejectedValue(appError(400, 'invalid_input', [{ field: 'file', code: 'format' }]));
      expect(await facade.savePhoto(new Blob(['x']))).toBe(false);
      expect(repository.read).not.toHaveBeenCalled();
    });

    it('the re-read itself failed: the retry looks first, and sends only if the photo is still not there', async () => {
      await opened(4);
      const picked = new Blob(['x']);
      repository.addPhoto.mockRejectedValue(appError(0));
      repository.read.mockRejectedValue(appError(0));
      expect(await facade.savePhoto(picked)).toBe(false);
      expect(facade.failurePhoto()).toBe('network');
      expect(repository.addPhoto).toHaveBeenCalledTimes(1);

      // still offline: the retry cannot look, sends nothing, and the next retry looks again
      expect(await facade.savePhoto(picked)).toBe(false);
      expect(repository.addPhoto).toHaveBeenCalledTimes(1);

      // back online: the first send had been saved → no second send
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 4 }, { id: 9 }] });
      expect(await facade.savePhoto(picked)).toBe(true);
      expect(repository.addPhoto).toHaveBeenCalledTimes(1);
      expect(ids()).toEqual([4, 9]);

      // next time, it was not saved: the retry sends
      const other = new Blob(['y']);
      repository.read.mockRejectedValue(appError(0));
      expect(await facade.savePhoto(other)).toBe(false);
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 4 }, { id: 9 }] });
      repository.addPhoto.mockResolvedValue([{ id: 4 }, { id: 9 }, { id: 12 }]);
      expect(await facade.savePhoto(other)).toBe(true);
      expect(repository.addPhoto).toHaveBeenCalledTimes(3);
      expect(ids()).toEqual([4, 9, 12]);
    });

    it('after an add of unknown outcome, another picture is sent, and the card says added only once it is saved', async () => {
      await opened(4);
      repository.addPhoto.mockRejectedValue(appError(0));
      repository.read.mockRejectedValue(appError(0));
      expect(await facade.savePhoto(new Blob(['first']))).toBe(false);

      // the first one was saved after all: that does not count for the second picture
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 4 }, { id: 9 }] });
      repository.addPhoto.mockRejectedValue(appError(400, 'invalid_input', [{ field: 'file', code: 'format' }]));
      const second = new Blob(['second']);
      expect(await facade.savePhoto(second)).toBe(false);
      expect(repository.addPhoto).toHaveBeenCalledTimes(2);
      expect(repository.addPhoto.mock.calls[1][1]).toBeInstanceOf(Blob);
      expect(images.prepare).toHaveBeenLastCalledWith(second);

      repository.addPhoto.mockResolvedValue([{ id: 4 }, { id: 9 }, { id: 13 }]);
      expect(await facade.savePhoto(second)).toBe(true);
      expect(repository.addPhoto).toHaveBeenCalledTimes(3);
      expect(ids()).toEqual([4, 9, 13]);
    });

    it('after an add of unknown outcome, the same file picked again counts as « Retry »: it looks first, no duplicate; a different file is sent', async () => {
      const file = (lastModified: number) => new File(['x'], 'tarte.jpg', { type: 'image/jpeg', lastModified });
      await opened(4);
      repository.addPhoto.mockRejectedValue(appError(0));
      repository.read.mockRejectedValue(appError(0));
      expect(await facade.savePhoto(file(1000))).toBe(false);

      // the same picture, picked again from the device (a new File object), was saved after all
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 4 }, { id: 9 }] });
      expect(await facade.savePhoto(file(1000))).toBe(true);
      expect(repository.addPhoto).toHaveBeenCalledTimes(1);
      expect(ids()).toEqual([4, 9]);

      // another lost send, then a different file (same name, another date): sent without looking
      repository.read.mockRejectedValue(appError(0));
      expect(await facade.savePhoto(file(1000))).toBe(false);
      repository.read.mockClear();
      repository.addPhoto.mockResolvedValue([{ id: 4 }, { id: 9 }, { id: 12 }]);
      expect(await facade.savePhoto(file(2000))).toBe(true);
      expect(repository.read).not.toHaveBeenCalled();
      expect(repository.addPhoto).toHaveBeenCalledTimes(3);
    });

    it('the look after an add of unknown outcome goes by photo ids, not by their count', async () => {
      const picked = new Blob(['x']);
      await opened(4, 5);
      repository.addPhoto.mockRejectedValue(appError(0));
      repository.read.mockRejectedValue(appError(0));
      expect(await facade.savePhoto(picked)).toBe(false);

      // saved as 9 while 5 was deleted from another device: as many photos, but a new one → no second send
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 4 }, { id: 9 }] });
      expect(await facade.savePhoto(picked)).toBe(true);
      expect(repository.addPhoto).toHaveBeenCalledTimes(1);
      expect(ids()).toEqual([4, 9]);

      // the same on the re-read right after the lost send
      await opened(4, 9);
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 9 }, { id: 11 }] });
      expect(await facade.savePhoto(new Blob(['y']))).toBe(true);
      expect(repository.addPhoto).toHaveBeenCalledTimes(2);
      expect(ids()).toEqual([9, 11]);
    });

    it('the marker of an add of unknown outcome is forgotten when a recipe opens, the form resets, or the photos are read again', async () => {
      const picked = new Blob(['x']);
      const unknownAdd = async () => {
        repository.addPhoto.mockRejectedValue(appError(0));
        repository.read.mockRejectedValue(appError(0));
        expect(await facade.savePhoto(picked)).toBe(false);
        repository.addPhoto.mockClear();
        repository.read.mockClear();
        repository.addPhoto.mockResolvedValue([{ id: 4 }, { id: 9 }]);
      };
      /** The same picture again: sent without looking first. */
      const sentWithoutLooking = async () => {
        expect(await facade.savePhoto(picked)).toBe(true);
        expect(repository.read).not.toHaveBeenCalled();
        expect(repository.addPhoto).toHaveBeenCalledTimes(1);
      };

      // another recipe (or the same) opened again
      await opened(4);
      await unknownAdd();
      await opened(4);
      repository.read.mockClear();
      await sentWithoutLooking();

      // a reset (a new form opened), then the recipe opened again
      await opened(4);
      await unknownAdd();
      facade.reset();
      await opened(4);
      repository.read.mockClear();
      await sentWithoutLooking();

      // a later add whose re-read succeeded: the photos are known again
      await opened(4);
      await unknownAdd();
      const other = new Blob(['y']);
      repository.addPhoto.mockRejectedValue(appError(500, 'internal_error'));
      repository.read.mockResolvedValue({ ...recipe, photos: [{ id: 4 }] });
      expect(await facade.savePhoto(other)).toBe(false);
      repository.addPhoto.mockClear();
      repository.read.mockClear();
      repository.addPhoto.mockResolvedValue([{ id: 4 }, { id: 9 }]);
      await sentWithoutLooking();
    });

    it('selectCover: the photos answered, that one first; a photo gone leaves the card and says so', async () => {
      await opened(1, 2, 3);
      repository.coverPhoto.mockResolvedValue([{ id: 3 }, { id: 1 }, { id: 2 }]);
      expect(await facade.selectCover(3)).toBe(true);
      expect(repository.coverPhoto).toHaveBeenCalledWith(7, 3);
      expect(ids()).toEqual([3, 1, 2]);

      repository.coverPhoto.mockRejectedValue(appError(404, 'photo_not_found'));
      expect(await facade.selectCover(2)).toBe(false);
      expect(facade.failurePhoto()).toBe('photoMissing');
      expect(facade.photoChange()).toBe('cover');
      expect(ids()).toEqual([3, 1]);
    });

    it('removePhoto: the photos left; a photo already gone counts as deleted; 500 is a failure', async () => {
      await opened(1, 2, 3);
      repository.deletePhoto.mockResolvedValue([{ id: 2 }, { id: 3 }]);
      expect(await facade.removePhoto(1)).toBe(true);
      expect(repository.deletePhoto).toHaveBeenCalledWith(7, 1);
      expect(ids()).toEqual([2, 3]);

      repository.deletePhoto.mockRejectedValue(appError(404, 'photo_not_found'));
      expect(await facade.removePhoto(3)).toBe(true);
      expect(ids()).toEqual([2]);

      repository.deletePhoto.mockRejectedValue(appError(500, 'internal_error'));
      expect(await facade.removePhoto(2)).toBe(false);
      expect(facade.failurePhoto()).toBe('server');
      expect(ids()).toEqual([2]);
    });

    it('no recipe opened: nothing is sent; another recipe opened meanwhile: the outcome is dropped', async () => {
      expect(await facade.savePhoto(new Blob(['x']))).toBe(false);
      expect(images.prepare).not.toHaveBeenCalled();

      await opened(1);
      const d = deferred<{ id: number }[]>();
      repository.addPhoto.mockReturnValue(d.promise);
      const adding = facade.savePhoto(new Blob(['x']));
      await vi.waitFor(() => expect(repository.addPhoto).toHaveBeenCalled());
      repository.read.mockResolvedValue({ ...recipe, id: 8, photos: [] });
      facade.select(8);
      await vi.waitFor(() => expect(facade.recipe()?.id).toBe(8));
      d.resolve([{ id: 1 }, { id: 2 }]);
      expect(await adding).toBe(false);
      expect(ids()).toEqual([]);
      expect(facade.statusPhoto()).toBe('idle');
    });
  });

  describe('reading a recipe on a photo', () => {
    const read: RecipeReading = {
      title: 'Crêpes', servings: null, category: null,
      ingredients: [{ quantity: 0.25, unit: 'kg', name: 'farine' }], steps: [], tags: ['rapide'],
    };

    it('redraws the picture, sends it, resolves the form draft; nothing is stored', async () => {
      const picked = new Blob(['big'], { type: 'image/png' });
      const sent = new Blob(['small'], { type: 'image/jpeg' });
      images.prepare.mockResolvedValue(sent);
      const d = deferred<RecipeReading>();
      repository.readPhoto.mockReturnValue(d.promise);
      const reading = facade.readPhoto(picked);
      expect(facade.statusReading()).toBe('loading');
      await vi.waitFor(() => expect(repository.readPhoto).toHaveBeenCalled());
      expect(images.prepare).toHaveBeenCalledWith(picked);
      expect(repository.readPhoto.mock.calls[0][0]).toBe(sent);
      d.resolve(read);
      expect(await reading).toEqual({
        title: 'Crêpes', servings: '4', category: 'main',
        ingredients: [{ quantity: '0,25', unit: 'kg', name: 'farine' }], steps: [''], tags: ['rapide'],
      });
      expect(facade.statusReading()).toBe('success');
      expect(facade.failureReading()).toBeNull();
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('a picture refused before sending is never sent, and says why', async () => {
      for (const [refusal, failure] of [['format', 'format'], ['unreadable', 'unreadable'], ['too_long', 'tooLarge']] as const) {
        images.prepare.mockResolvedValue(refusal);
        expect(await facade.readPhoto(new Blob(['x']))).toBeNull();
        expect(facade.statusReading()).toBe('error');
        expect(facade.failureReading()).toBe(failure);
      }
      expect(repository.readPhoto).not.toHaveBeenCalled();
    });

    it.each([
      [appError(400, 'invalid_input', [{ field: 'file', code: 'format' }]), 'format'],
      [appError(400, 'invalid_input', [{ field: 'file', code: 'too_long' }]), 'tooLarge'],
      [appError(422, 'no_recipe_found'), 'noRecipe'],
      [appError(503, 'reading_unavailable'), 'unavailable'],
      [appError(502, 'reading_failed'), 'failed'],
      [appError(0), 'failed'],
      [appError(404), 'failed'],
    ] as const)('an API refusal %o is the failure %s; reading again works', async (error, failure) => {
      repository.readPhoto.mockRejectedValue(error);
      expect(await facade.readPhoto(new Blob(['x']))).toBeNull();
      expect(facade.failureReading()).toBe(failure);
      repository.readPhoto.mockResolvedValue(read);
      expect(await facade.readPhoto(new Blob(['x']))).not.toBeNull();
      expect(facade.failureReading()).toBeNull();
    });

    it('cancelReading: the wait stops, null, back to idle; the late answer changes nothing', async () => {
      const d = deferred<RecipeReading>();
      repository.readPhoto.mockReturnValue(d.promise);
      const reading = facade.readPhoto(new Blob(['x']));
      await vi.waitFor(() => expect(repository.readPhoto).toHaveBeenCalled());
      const signal = repository.readPhoto.mock.calls[0][1] as AbortSignal;
      facade.cancelReading();
      expect(signal.aborted).toBe(true);
      expect(facade.statusReading()).toBe('idle');
      d.reject(appError(0));
      expect(await reading).toBeNull();
      expect(facade.statusReading()).toBe('idle');
      expect(facade.failureReading()).toBeNull();
    });

    it('a cancel while the picture is being redrawn sends nothing', async () => {
      let redrawn!: (b: Blob) => void;
      images.prepare.mockReturnValue(new Promise((ok) => (redrawn = ok)));
      const reading = facade.readPhoto(new Blob(['x']));
      facade.cancelReading();
      redrawn(new Blob(['jpeg']));
      expect(await reading).toBeNull();
      expect(repository.readPhoto).not.toHaveBeenCalled();
    });

    it('a screen opening (reset) abandons the reading', async () => {
      const d = deferred<RecipeReading>();
      repository.readPhoto.mockReturnValue(d.promise);
      const reading = facade.readPhoto(new Blob(['x']));
      await vi.waitFor(() => expect(repository.readPhoto).toHaveBeenCalled());
      facade.reset();
      d.resolve(read);
      expect(await reading).toBeNull();
      expect(facade.statusReading()).toBe('idle');
    });

    describe('Ollama first, Claude when the cook accepts it', () => {
      const sent = new Blob(['small'], { type: 'image/jpeg' });
      const readers = () => repository.readPhoto.mock.calls.map((c) => c[2]);

      /** A first reading by Ollama that fails with `error`. */
      async function ollamaFails(error: unknown) {
        images.prepare.mockResolvedValue(sent);
        repository.readPhoto.mockRejectedValueOnce(error);
        expect(await facade.readPhoto(new Blob(['picked']))).toBeNull();
      }

      it('a photo is always read by Ollama first; nothing offered while reading or once read', async () => {
        images.prepare.mockResolvedValue(sent);
        const d = deferred<RecipeReading>();
        repository.readPhoto.mockReturnValue(d.promise);
        const reading = facade.readPhoto(new Blob(['x']));
        await vi.waitFor(() => expect(repository.readPhoto).toHaveBeenCalled());
        expect(readers()).toEqual(['ollama']);
        expect(facade.offerClaude()).toBe(false);
        d.resolve(read);
        await reading;
        expect(facade.offerClaude()).toBe(false);
        expect(await facade.readWithClaude()).toBeNull();
        expect(readers()).toEqual(['ollama']);
      });

      it.each([
        [appError(422, 'no_recipe_found'), true],
        [appError(503, 'reading_unavailable'), true],
        [appError(502, 'reading_failed'), true],
        [appError(0), true],
        [appError(500, 'internal_error'), true],
        [appError(400, 'invalid_input', [{ field: 'file', code: 'format' }]), false],
        [appError(400, 'invalid_input', [{ field: 'file', code: 'too_long' }]), false],
        [appError(413), false],
      ] as const)('Ollama failing with %o offers Claude: %s', async (error, offered) => {
        await ollamaFails(error);
        expect(facade.offerClaude()).toBe(offered);
      });

      it('a picture refused before sending never offers Claude', async () => {
        images.prepare.mockResolvedValue('format');
        await facade.readPhoto(new Blob(['x']));
        expect(facade.offerClaude()).toBe(false);
        expect(await facade.readWithClaude()).toBeNull();
        expect(repository.readPhoto).not.toHaveBeenCalled();
      });

      it('readWithClaude: the same redrawn picture, reader claude, the same outcome as a reading', async () => {
        await ollamaFails(appError(502, 'reading_failed'));
        const d = deferred<RecipeReading>();
        repository.readPhoto.mockReturnValue(d.promise);
        const reading = facade.readWithClaude();
        expect(facade.statusReading()).toBe('loading');
        expect(facade.offerClaude()).toBe(false);
        expect(facade.failureReading()).toBeNull();
        expect(readers()).toEqual(['ollama', 'claude']);
        expect(repository.readPhoto.mock.calls[1][0]).toBe(sent);
        expect(images.prepare).toHaveBeenCalledTimes(1);
        d.resolve(read);
        expect((await reading)?.title).toBe('Crêpes');
        expect(facade.statusReading()).toBe('success');
        expect(facade.offerClaude()).toBe(false);
      });

      it('a failure of Claude is said as usual and offers nothing more', async () => {
        await ollamaFails(appError(422, 'no_recipe_found'));
        repository.readPhoto.mockRejectedValueOnce(appError(503, 'reading_unavailable'));
        expect(await facade.readWithClaude()).toBeNull();
        expect(facade.failureReading()).toBe('unavailable');
        expect(facade.offerClaude()).toBe(false);
        expect(await facade.readWithClaude()).toBeNull();
        expect(readers()).toEqual(['ollama', 'claude']);
      });

      it('declineClaude: the offer goes, the failure stays, nothing is sent to Claude', async () => {
        await ollamaFails(appError(502, 'reading_failed'));
        facade.declineClaude();
        expect(facade.offerClaude()).toBe(false);
        expect(facade.failureReading()).toBe('failed');
        expect(await facade.readWithClaude()).toBeNull();
        expect(readers()).toEqual(['ollama']);
      });

      it('cancelReading during the reading by Claude: back to idle, nothing offered', async () => {
        await ollamaFails(appError(0));
        const d = deferred<RecipeReading>();
        repository.readPhoto.mockReturnValue(d.promise);
        const reading = facade.readWithClaude();
        facade.cancelReading();
        d.resolve(read);
        expect(await reading).toBeNull();
        expect(facade.statusReading()).toBe('idle');
        expect(facade.offerClaude()).toBe(false);
      });

      it('a screen opening (reset) forgets the offer', async () => {
        await ollamaFails(appError(0));
        facade.reset();
        expect(facade.offerClaude()).toBe(false);
        expect(await facade.readWithClaude()).toBeNull();
      });
    });

    it('a picture held on the list is taken once by the new screen, and survives reset', () => {
      const picked = new Blob(['x']);
      expect(facade.takePhotoToRead()).toBeNull();
      facade.holdPhotoToRead(picked);
      facade.reset();
      expect(facade.takePhotoToRead()).toBe(picked);
      expect(facade.takePhotoToRead()).toBeNull();
    });
  });
});

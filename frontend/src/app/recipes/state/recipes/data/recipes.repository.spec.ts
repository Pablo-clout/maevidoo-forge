import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LIST_PAGE_SIZE, READING_TIMEOUT_MS, REQUEST_TIMEOUT_MS, ReadingReader } from '../model/recipes.model';
import { RecipesRepository } from './recipes.repository';

describe('RecipesRepository', () => {
  let repository: RecipesRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RecipesRepository, provideHttpClient(), provideHttpClientTesting()] });
    repository = TestBed.inject(RecipesRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('PUT sends the version read', async () => {
    const promise = repository.edit(
      3,
      { title: 'T', servings: 2, category: 'main', ingredients: [{ quantity: null, unit: null, name: 'sel' }], steps: [{ text: 'a' }], tags: [] },
      5,
    );
    const req = http.expectOne('/api/recipes/3');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.version).toBe(5);
    req.flush({ id: 3, title: 'T', servings: 2, category: 'main', ingredients: [], steps: [], tags: [], version: 6, createdAt: '', editedAt: '' });
    expect((await promise).version).toBe(6);
  });

  it('rejects with an AppError, and an aborted request rejects too', async () => {
    const read = repository.read(9);
    http.expectOne('/api/recipes/9').flush({ code: 'recipe_not_found' }, { status: 404, statusText: 'Not Found' });
    await expect(read).rejects.toEqual({ status: 404, code: 'recipe_not_found', fields: [] });

    const controller = new AbortController();
    const list = repository.list(0, undefined, controller.signal);
    const req = http.expectOne('/api/recipes?page=0&size=20');
    controller.abort();
    expect(req.cancelled).toBe(true);
    await expect(list).rejects.toMatchObject({ status: 0 });
  });

  it('GET asks for one page and tells whether another follows', async () => {
    const list = repository.list(1);
    const req = http.expectOne((r) => r.url === '/api/recipes');
    expect(req.request.params.get('page')).toBe('1');
    expect(req.request.params.get('size')).toBe(String(LIST_PAGE_SIZE));
    expect(req.request.params.has('q')).toBe(false);
    const daube = { id: 4, title: 'Daube', servings: 6, category: 'main', tags: ['hiver'], editedAt: 'x', coverPhotoId: 31 };
    req.flush({ items: [daube], page: 1, size: 20, totalItems: 41, totalPages: 3 });
    expect(await list).toEqual({ items: [daube], page: 1, hasMore: true });

    const last = repository.list(2);
    http.expectOne('/api/recipes?page=2&size=20').flush({ items: [], page: 2, size: 20, totalItems: 41, totalPages: 3 });
    expect((await last).hasMore).toBe(false);
  });

  it('GET sends only the filters given, the search trimmed', async () => {
    const list = repository.list(0, { query: '  tarte pommes ', category: 'dessert', tags: ['été', 'rapide'] });
    const req = http.expectOne((r) => r.url === '/api/recipes');
    expect(req.request.params.get('q')).toBe('tarte pommes');
    expect(req.request.params.get('category')).toBe('dessert');
    expect(req.request.params.getAll('tag')).toEqual(['été', 'rapide']);
    req.flush({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 });
    await list;

    repository.list(0, { query: '   ', category: null, tags: [] });
    const bare = http.expectOne((r) => r.url === '/api/recipes');
    expect(bare.request.params.keys()).toEqual(['page', 'size']);
    bare.flush({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 });
  });

  it('GET tags asks for 8 suggestions holding the text typed, and reads names and counts', async () => {
    const tags = repository.tags('  Ét ');
    http
      .expectOne('/api/recipes/tags?page=0&size=8&q=%C3%89t')
      .flush({ items: [{ name: 'été', recipes: 2 }], page: 0, size: 8, totalItems: 1, totalPages: 1 });
    expect(await tags).toEqual([{ name: 'été', recipes: 2 }]);
    const all = repository.tags('');
    http.expectOne('/api/recipes/tags?page=0&size=8').flush({ items: [], page: 0, size: 8, totalItems: 0, totalPages: 0 });
    expect(await all).toEqual([]);
  });

  it('an unknown category from a newer API reads as the default one', async () => {
    const read = repository.read(1);
    http.expectOne('/api/recipes/1').flush({
      id: 1, title: 'T', servings: 2, category: 'brunch', ingredients: [], steps: [], tags: [], version: 0, createdAt: '', editedAt: '',
    });
    expect((await read).category).toBe('main');
  });

  it('DELETE resolves on 204', async () => {
    const deleting = repository.delete(4);
    const req = http.expectOne('/api/recipes/4');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await expect(deleting).resolves.toBeUndefined();
  });

  it('photos: a recipe reads its photos, cover first; a line its cover; an older API reads as none', async () => {
    const read = repository.read(1);
    http.expectOne('/api/recipes/1').flush({
      id: 1, title: 'T', servings: 2, category: 'main', ingredients: [], steps: [], tags: [], photos: [{ id: 5 }, { id: 2 }], version: 0, createdAt: '', editedAt: '',
    });
    expect((await read).photos).toEqual([{ id: 5 }, { id: 2 }]);

    const older = repository.read(2);
    http.expectOne('/api/recipes/2').flush({
      id: 2, title: 'T', servings: 2, category: 'main', ingredients: [], steps: [], tags: [], version: 0, createdAt: '', editedAt: '',
    });
    expect((await older).photos).toEqual([]);

    const list = repository.list(0);
    http.expectOne('/api/recipes?page=0&size=20').flush({
      items: [{ id: 2, title: 'T', servings: 2, category: 'main', tags: [], editedAt: '' }], page: 0, size: 20, totalItems: 1, totalPages: 1,
    });
    expect((await list).items[0].coverPhotoId).toBeNull();
  });

  it('POST photos sends the image as the multipart part "file" and reads the photos back', async () => {
    const image = new Blob(['jpeg'], { type: 'image/jpeg' });
    const adding = repository.addPhoto(7, image);
    const req = http.expectOne('/api/recipes/7/photos');
    expect(req.request.method).toBe('POST');
    const body = req.request.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    const file = body.get('file') as File;
    expect(file.type).toBe('image/jpeg');
    expect(file.size).toBe(4);
    req.flush({ photos: [{ id: 1 }, { id: 2 }] }, { status: 201, statusText: 'Created' });
    expect(await adding).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('PUT …/cover and DELETE a photo read the photos back; a refusal is an AppError with its field code', async () => {
    const cover = repository.coverPhoto(7, 2);
    const put = http.expectOne('/api/recipes/7/photos/2/cover');
    expect(put.request.method).toBe('PUT');
    put.flush({ photos: [{ id: 2 }, { id: 1 }] });
    expect(await cover).toEqual([{ id: 2 }, { id: 1 }]);

    const deleting = repository.deletePhoto(7, 2);
    const del = http.expectOne('/api/recipes/7/photos/2');
    expect(del.request.method).toBe('DELETE');
    del.flush({ photos: [{ id: 1 }] });
    expect(await deleting).toEqual([{ id: 1 }]);

    const full = repository.addPhoto(7, new Blob(['x']));
    http
      .expectOne('/api/recipes/7/photos')
      .flush(
        { type: 'about:blank', title: 't', status: 400, code: 'invalid_input', errors: [{ field: 'photos', code: 'list_too_long', message: 'm' }] },
        { status: 400, statusText: 'Bad Request' },
      );
    await expect(full).rejects.toEqual({ status: 400, code: 'invalid_input', fields: [{ field: 'photos', code: 'list_too_long' }] });
  });

  it('POST /api/recipes/readings?reader=ollama sends the picture as the part `file` and reads the draft', async () => {
    const reading = repository.readPhoto(new Blob(['jpeg'], { type: 'image/jpeg' }), undefined, 'ollama');
    const req = http.expectOne('/api/recipes/readings?reader=ollama');
    expect(req.request.method).toBe('POST');
    const file = (req.request.body as FormData).get('file') as File;
    expect(file.type).toBe('image/jpeg');
    expect(file.size).toBe(4);
    req.flush({
      title: 'Crêpes', servings: null, category: 'brunch',
      ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }], steps: [{ text: 'Mélanger.' }], tags: [],
    });
    expect(await reading).toEqual({
      title: 'Crêpes', servings: null, category: null,
      ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }], steps: [{ text: 'Mélanger.' }], tags: [],
    });
  });

  it('reader claude is asked with ?reader=claude', async () => {
    const reading = repository.readPhoto(new Blob(['x']), undefined, 'claude');
    http.expectOne('/api/recipes/readings?reader=claude').flush({ title: 'Tarte', servings: 2, category: 'dessert', ingredients: [], steps: [], tags: [] });
    expect((await reading).title).toBe('Tarte');
  });

  it('a refused reading is an AppError with its code; an answer of another shape fails without a TypeError', async () => {
    const none = repository.readPhoto(new Blob(['x']), undefined, 'ollama');
    http.expectOne('/api/recipes/readings?reader=ollama').flush({ code: 'no_recipe_found' }, { status: 422, statusText: 'Unprocessable Content' });
    await expect(none).rejects.toEqual({ status: 422, code: 'no_recipe_found', fields: [] });

    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const odd = repository.readPhoto(new Blob(['x']), undefined, 'ollama');
    http.expectOne('/api/recipes/readings?reader=ollama').flush({ unexpected: true });
    await expect(odd).rejects.toEqual({ status: 500, code: 'malformed_answer', fields: [] });
    log.mockRestore();
  });

  it.each([
    ['ollama', 150_000],
    ['claude', 120_000],
  ] as const)('a reading by %s answered after %i ms fails as unanswered', async (reader, limit) => {
    vi.useFakeTimers();
    try {
      const slow = repository.readPhoto(new Blob(['x']), undefined, reader);
      const req = http.expectOne(`/api/recipes/readings?reader=${reader}`);
      const outcome = expect(slow).rejects.toEqual({ status: 0, code: null, fields: [] });
      vi.advanceTimersByTime(limit - 1);
      expect(req.cancelled).toBe(false);
      vi.advanceTimersByTime(1);
      await outcome;
      expect(req.cancelled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('recipes/T05', () => {
    const recipeDto = { id: 3, title: 'T', servings: 2, category: 'main', ingredients: [], steps: [], tags: [], version: 0, createdAt: '', editedAt: '' };
    const input = { title: 'T', servings: 2, category: 'main' as const, ingredients: [{ quantity: null, unit: null, name: 'sel' }], steps: [{ text: 'a' }], tags: [] };

    it('POST sends the Idempotency-Key it is given (AC-1)', async () => {
      const created = repository.create(input, 'k-1');
      const req = http.expectOne('/api/recipes');
      expect(req.request.method).toBe('POST');
      expect(req.request.headers.get('Idempotency-Key')).toBe('k-1');
      req.flush(recipeDto, { status: 201, statusText: 'Created' });
      expect((await created).id).toBe(3);
    });

    it('creationKey: a version 4 UUID, a new one each time', () => {
      const a = repository.creationKey();
      expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(repository.creationKey()).not.toBe(a);
    });

    it('a request unanswered after 30 s fails as unanswered (status 0), and is cancelled (AC-8)', async () => {
      vi.useFakeTimers();
      try {
        const created = repository.create(input, 'k-2');
        const req = http.expectOne('/api/recipes');
        const outcome = expect(created).rejects.toEqual({ status: 0, code: null, fields: [] });
        await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
        expect(req.cancelled).toBe(false);
        await vi.advanceTimersByTimeAsync(1);
        await outcome;
        expect(req.cancelled).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('a reading keeps its own, longer, timeout', async () => {
      vi.useFakeTimers();
      try {
        const reading = repository.readPhoto(new Blob(['x']), undefined, ReadingReader.Ollama);
        const req = http.expectOne((r) => r.url === '/api/recipes/readings');
        await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
        expect(req.cancelled).toBe(false);
        const outcome = expect(reading).rejects.toMatchObject({ status: 0 });
        await vi.advanceTimersByTimeAsync(READING_TIMEOUT_MS.ollama);
        await outcome;
      } finally {
        vi.useRealTimers();
      }
    });

    it('a 200 that is not the contract\'s shape: logged once, rejects as 500 malformed_answer, never a TypeError (AC-9)', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const read = repository.read(3);
        const odd = { id: 3, title: 'T' };
        http.expectOne('/api/recipes/3').flush(odd);
        await expect(read).rejects.toEqual({ status: 500, code: 'malformed_answer', fields: [] });
        expect(log).toHaveBeenCalledTimes(1);
        expect(log.mock.calls[0]).toContain(odd);

        const list = repository.list(0);
        http.expectOne('/api/recipes?page=0&size=20').flush('<html>proxy</html>');
        await expect(list).rejects.toEqual({ status: 500, code: 'malformed_answer', fields: [] });
        expect(log).toHaveBeenCalledTimes(2);
      } finally {
        log.mockRestore();
      }
    });
  });
});

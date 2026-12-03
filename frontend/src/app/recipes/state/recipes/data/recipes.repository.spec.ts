import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LIST_PAGE_SIZE } from '../model/recipes.model';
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
    const promise = repository.edit(3, { title: 'T', servings: 2, ingredients: [{ quantity: null, unit: null, name: 'sel' }], steps: [{ text: 'a' }] }, 5);
    const req = http.expectOne('/api/recipes/3');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.version).toBe(5);
    req.flush({ id: 3, title: 'T', servings: 2, ingredients: [], steps: [], version: 6, createdAt: '', editedAt: '' });
    expect((await promise).version).toBe(6);
  });

  it('rejects with an AppError, and an aborted request rejects too', async () => {
    const read = repository.read(9);
    http.expectOne('/api/recipes/9').flush({ code: 'recipe_not_found' }, { status: 404, statusText: 'Not Found' });
    await expect(read).rejects.toEqual({ status: 404, code: 'recipe_not_found', fields: [] });

    const controller = new AbortController();
    const list = repository.list(0, controller.signal);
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
    req.flush({ items: [{ id: 4, title: 'Daube', servings: 6, editedAt: 'x' }], page: 1, size: 20, totalItems: 41, totalPages: 3 });
    expect(await list).toEqual({ items: [{ id: 4, title: 'Daube', servings: 6, editedAt: 'x' }], page: 1, hasMore: true });

    const last = repository.list(2);
    http.expectOne('/api/recipes?page=2&size=20').flush({ items: [], page: 2, size: 20, totalItems: 41, totalPages: 3 });
    expect((await last).hasMore).toBe(false);
  });

  it('DELETE resolves on 204', async () => {
    const deleting = repository.delete(4);
    const req = http.expectOne('/api/recipes/4');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await expect(deleting).resolves.toBeUndefined();
  });
});

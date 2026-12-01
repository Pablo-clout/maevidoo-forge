import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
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
    const promesse = repository.edit(3, { title: 'T', servings: 2, ingredients: [{ quantity: null, unit: null, name: 'sel' }], steps: [{ text: 'a' }] }, 5);
    const req = http.expectOne('/api/recipes/3');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.version).toBe(5);
    req.flush({ id: 3, title: 'T', servings: 2, ingredients: [], steps: [], version: 6, createdAt: '', editedAt: '' });
    expect((await promesse).version).toBe(6);
  });

  it('rejects with an AppError, and an aborted request rejects too', async () => {
    const read = repository.read(9);
    http.expectOne('/api/recipes/9').flush({ code: 'recipe_not_found' }, { status: 404, statusText: 'Not Found' });
    await expect(read).rejects.toEqual({ status: 404, code: 'recipe_not_found', fields: [] });

    const controller = new AbortController();
    const list = repository.list(controller.signal);
    const req = http.expectOne('/api/recipes');
    controller.abort();
    expect(req.cancelled).toBe(true);
    await expect(list).rejects.toMatchObject({ status: 0 });
  });

  it('DELETE resolves on 204', async () => {
    const deleting = repository.delete(4);
    const req = http.expectOne('/api/recipes/4');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await expect(deleting).resolves.toBeUndefined();
  });
});

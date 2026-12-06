import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CookingRepository } from './cooking.repository';

describe('CookingRepository', () => {
  let repository: CookingRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CookingRepository, provideHttpClient(), provideHttpClientTesting()],
    });
    repository = TestBed.inject(CookingRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('GET /api/recipes/{id}: the fields the kitchen mode reads', async () => {
    const read = repository.read(7);
    const req = http.expectOne('/api/recipes/7');
    expect(req.request.method).toBe('GET');
    req.flush({
      id: 7,
      title: 'Crêpes',
      servings: 4,
      category: 'dessert',
      tags: ['été'],
      version: 2,
      createdAt: '',
      editedAt: '',
      ingredients: [
        { quantity: 200, unit: 'g', name: 'farine' },
        { quantity: null, unit: null, name: 'sel' },
      ],
      steps: [{ text: 'Mélanger.' }],
    });
    expect(await read).toEqual({
      id: 7,
      title: 'Crêpes',
      servings: 4,
      ingredients: [
        { quantity: 200, unit: 'g', name: 'farine' },
        { quantity: null, unit: null, name: 'sel' },
      ],
      steps: [{ text: 'Mélanger.' }],
    });
  });

  it('rejects with an AppError: 404 with its code, 500 in plain text, an aborted request', async () => {
    const missing = repository.read(9);
    http.expectOne('/api/recipes/9').flush({ code: 'recipe_not_found' }, { status: 404, statusText: 'Not Found' });
    await expect(missing).rejects.toEqual({ status: 404, code: 'recipe_not_found', fields: [] });

    const broken = repository.read(3);
    http.expectOne('/api/recipes/3').flush('Bad gateway', { status: 502, statusText: 'Bad Gateway' });
    await expect(broken).rejects.toEqual({ status: 502, code: null, fields: [] });

    const controller = new AbortController();
    const aborted = repository.read(4, controller.signal);
    const req = http.expectOne('/api/recipes/4');
    controller.abort();
    expect(req.cancelled).toBe(true);
    await expect(aborted).rejects.toMatchObject({ status: 0 });
  });

  // kitchen/T02 AC-5
  it('an answer that is not a recipe of the contract: logged to the console, rejects as a server fault (not "no answer")', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      for (const answer of [
        null,
        'Bad gateway',
        { id: 7, title: 'Crêpes', servings: 4, ingredients: [], steps: null },
        { id: 7, title: 'Crêpes', servings: 4, ingredients: [{ quantity: '200', unit: 'g', name: 'farine' }], steps: [] },
        { id: 7, title: 'Crêpes', servings: 4, ingredients: [], steps: [{ text: 1 }] },
        { id: '7', title: 'Crêpes', servings: 4, ingredients: [], steps: [] },
      ]) {
        log.mockClear();
        const read = repository.read(7);
        http.expectOne('/api/recipes/7').flush(answer);
        await expect(read).rejects.toEqual({ status: 500, code: 'malformed_answer', fields: [] });
        expect(log).toHaveBeenCalledTimes(1);
        expect(log.mock.calls[0]).toContain(answer);
      }
      // transport failures are not logged: the screen already says them
      log.mockClear();
      const broken = repository.read(3);
      http.expectOne('/api/recipes/3').flush('Bad gateway', { status: 502, statusText: 'Bad Gateway' });
      await expect(broken).rejects.toMatchObject({ status: 502 });
      expect(log).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });
});

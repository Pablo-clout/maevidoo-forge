import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CompositionRepository } from './composition.repository';

const amount = (value: number, complete = true, known = true) => ({ value, complete, known });
const nutrients = {
  energyKcal: amount(523),
  protein: amount(12.3),
  carbohydrates: amount(60.2),
  sugars: amount(4.1),
  fat: amount(20),
  saturatedFat: amount(8.5, false),
  fibre: amount(2.2),
  salt: amount(0.4),
};

describe('CompositionRepository', () => {
  let repository: CompositionRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CompositionRepository, provideHttpClient(), provideHttpClientTesting()],
    });
    repository = TestBed.inject(CompositionRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('GET /api/recipes/{id}: the fields the nutrition screen reads', async () => {
    const read = repository.read(7);
    const req = http.expectOne('/api/recipes/7');
    expect(req.request.method).toBe('GET');
    req.flush({
      id: 7,
      title: 'Crêpes',
      servings: 4,
      category: 'dessert',
      tags: [],
      version: 2,
      ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }],
      steps: [{ text: 'Mélanger.' }],
    });
    expect(await read).toEqual({
      id: 7,
      title: 'Crêpes',
      servings: 4,
      ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }],
    });
  });

  it('POST /api/nutrition/composition: sends servings and ingredients, reads the composition', async () => {
    const composed = repository.compose(4, [
      { quantity: 250, unit: 'g', name: 'farine' },
      { quantity: null, unit: null, name: 'sel' },
    ]);
    const req = http.expectOne('/api/nutrition/composition');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      servings: 4,
      ingredients: [
        { quantity: 250, unit: 'g', name: 'farine' },
        { quantity: null, unit: null, name: 'sel' },
      ],
    });
    const body = {
      servings: 4,
      total: nutrients,
      perServing: nutrients,
      ingredients: [
        { name: 'farine', food: { code: '9410', name: 'Farine de blé', extra: 1 }, matchedBy: 'automatic', grams: 250, weight: 'exact' },
        { name: 'sel', food: null, matchedBy: 'none', grams: null, weight: 'unknown' },
      ],
      estimated: false,
      uncounted: 1,
    };
    req.flush(body);
    const composition = await composed;
    expect(composition.ingredients[0].food).toEqual({ code: '9410', name: 'Farine de blé' });
    expect(composition.ingredients[1]).toEqual({ name: 'sel', food: null, matchedBy: 'none', grams: null, weight: 'unknown' });
    expect(composition.perServing.saturatedFat).toEqual({ value: 8.5, complete: false, known: true });
    expect(composition.uncounted).toBe(1);
    expect(composition.estimated).toBe(false);
  });

  it('GET /api/nutrition/foods?q=: the foods of the first page', async () => {
    const found = repository.searchFoods('farine de blé');
    const req = http.expectOne((r) => r.url === '/api/nutrition/foods');
    expect(req.request.params.get('q')).toBe('farine de blé');
    req.flush({ items: [{ code: '9436', name: 'Farine de blé' }], page: 0, size: 20, totalItems: 1, totalPages: 1 });
    expect(await found).toEqual([{ code: '9436', name: 'Farine de blé' }]);
  });

  // nutrition/T04 (C-31): half an emoji cannot go in an address — a rejected AppError, never a throw nor a wait
  it('a text the address cannot hold rejects with an AppError, without a request', async () => {
    await expect(repository.searchFoods('sel \ud83e')).rejects.toEqual({ status: 0, code: null, fields: [] });
    await expect(repository.forget('sel \ud83e')).rejects.toEqual({ status: 0, code: null, fields: [] });
    http.expectNone(() => true);
  });

  it('PUT /api/nutrition/choices and DELETE /api/nutrition/choices?ingredient=', async () => {
    const chosen = repository.choose({ ingredient: 'œufs', foodCode: '22000' });
    const put = http.expectOne('/api/nutrition/choices');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ ingredient: 'œufs', foodCode: '22000' });
    put.flush({ ingredient: 'œufs', food: { code: '22000', name: 'Œuf, cru' } });
    await expect(chosen).resolves.toBeUndefined();

    const forgotten = repository.forget('œufs');
    const del = http.expectOne((r) => r.url === '/api/nutrition/choices' && r.method === 'DELETE');
    expect(del.request.params.get('ingredient')).toBe('œufs');
    del.flush(null, { status: 204, statusText: 'No Content' });
    await expect(forgotten).resolves.toBeUndefined();
  });

  it('rejects with an AppError: 404 with its code, 500 in plain text, an aborted request', async () => {
    const missing = repository.read(9);
    http.expectOne('/api/recipes/9').flush({ code: 'recipe_not_found' }, { status: 404, statusText: 'Not Found' });
    await expect(missing).rejects.toEqual({ status: 404, code: 'recipe_not_found', fields: [] });

    const broken = repository.compose(1, [{ quantity: 1, unit: null, name: 'x' }]);
    http.expectOne('/api/nutrition/composition').flush('Bad gateway', { status: 502, statusText: 'Bad Gateway' });
    await expect(broken).rejects.toEqual({ status: 502, code: null, fields: [] });

    const controller = new AbortController();
    const aborted = repository.searchFoods('lait', controller.signal);
    const req = http.expectOne((r) => r.url === '/api/nutrition/foods');
    controller.abort();
    expect(req.cancelled).toBe(true);
    await expect(aborted).rejects.toMatchObject({ status: 0 });
  });

  it('a 200 answer that is not the contract: logged once, rejects as 500 malformed_answer (the shared rule)', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const foods = repository.searchFoods('lait');
      http.expectOne((r) => r.url === '/api/nutrition/foods').flush({ items: null });
      await expect(foods).rejects.toEqual({ status: 500, code: 'malformed_answer', fields: [] });
      expect(log).toHaveBeenCalledTimes(1);
    } finally {
      log.mockRestore();
    }
  });
});

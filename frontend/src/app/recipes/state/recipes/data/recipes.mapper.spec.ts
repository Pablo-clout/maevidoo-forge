import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { draftFromReading, toAppError, toInputDto, toReading } from './recipes.mapper';

const response = (status: number, error: unknown) =>
  new HttpErrorResponse({ status, error, headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }) });

describe('toAppError', () => {
  it('keeps status, code and field codes, never the server texts', () => {
    const e = toAppError(
      response(400, {
        type: 'about:blank', title: 'Invalid request', status: 400, code: 'invalid_input',
        errors: [{ field: 'ingredients[0].name', code: 'required', message: 'The name is required.' }],
      }),
    );
    expect(e).toEqual({ status: 400, code: 'invalid_input', fields: [{ field: 'ingredients[0].name', code: 'required' }] });
  });

  it('a plain-text body (proxy 502/504) or no answer: status only', () => {
    expect(toAppError(response(502, 'Error occurred while trying to proxy'))).toEqual({ status: 502, code: null, fields: [] });
    expect(toAppError(response(0, new ProgressEvent('error')))).toEqual({ status: 0, code: null, fields: [] });
    expect(toAppError(new Error('aborted'))).toEqual({ status: 0, code: null, fields: [] });
  });
});

describe('toInputDto', () => {
  it('sends the contract fields only', () => {
    expect(
      toInputDto({
        title: 'T', servings: 2, category: 'side', ingredients: [{ quantity: 0.5, unit: null, name: 'lait' }],
        steps: [{ text: 'a' }], tags: ['été'],
      }),
    ).toEqual({
      title: 'T', servings: 2, category: 'side', ingredients: [{ quantity: 0.5, unit: null, name: 'lait' }],
      steps: [{ text: 'a' }], tags: ['été'],
    });
  });
});

describe('toReading and draftFromReading', () => {
  const read = {
    title: 'Tarte aux pommes',
    servings: 6,
    category: 'dessert',
    ingredients: [
      { quantity: 0.5, unit: 'kg', name: 'pommes' },
      { quantity: null, unit: null, name: 'sel' },
    ],
    steps: [{ text: 'Éplucher.' }, { text: 'Cuire 30 min.' }],
    tags: ['automne'],
  };

  it('fills the form with what was read: quantities with a decimal comma, no unit as empty', () => {
    expect(draftFromReading(toReading(read))).toEqual({
      title: 'Tarte aux pommes',
      servings: '6',
      category: 'dessert',
      ingredients: [
        { quantity: '0,5', unit: 'kg', name: 'pommes' },
        { quantity: '', unit: '', name: 'sel' },
      ],
      steps: ['Éplucher.', 'Cuire 30 min.'],
      tags: ['automne'],
    });
  });

  it('what was not read is what an empty form holds: 4 servings, « Plat », one empty row of each', () => {
    const nothing = { title: null, servings: null, category: null, ingredients: [], steps: [], tags: [] };
    expect(draftFromReading(toReading(nothing))).toEqual({
      title: '',
      servings: '4',
      category: 'main',
      ingredients: [{ quantity: '', unit: '', name: '' }],
      steps: [''],
      tags: [],
    });
  });

  it('a category the app does not know reads as not read', () => {
    expect(toReading({ ...read, category: 'brunch' }).category).toBeNull();
    expect(draftFromReading(toReading({ ...read, category: 'brunch' })).category).toBe('main');
  });
});

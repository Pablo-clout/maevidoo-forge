import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { toAppError, toInputDto } from './recipes.mapper';

const response = (status: number, error: unknown) =>
  new HttpErrorResponse({ status, error, headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }) });

describe('versAppError', () => {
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

describe('versInputDto', () => {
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

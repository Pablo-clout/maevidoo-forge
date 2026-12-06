import { appError } from '@app/shared-state/core';
import { Opening, idFrom, openingOf } from './opening';

describe('idFrom', () => {
  it('reads digits as the id; anything else is NaN (not found)', () => {
    expect(idFrom('7')).toBe(7);
    expect(idFrom('0042')).toBe(42);
    for (const raw of [undefined, '', 'abc', '7a', '-1', '1.5', ' 7']) expect(idFrom(raw)).toBeNaN();
  });
});

describe('openingOf', () => {
  const recipe = { id: 7 };

  it('null once the recipe is there to show', () => {
    expect(openingOf('success', recipe, null)).toBeNull();
  });

  it('loading before and during the request, and on a success without a recipe', () => {
    expect(openingOf('idle', null, null)).toBe(Opening.Loading);
    expect(openingOf('loading', null, null)).toBe(Opening.Loading);
    expect(openingOf('loading', recipe, null)).toBe(Opening.Loading);
    expect(openingOf('success', null, null)).toBe(Opening.Loading);
  });

  it('missing on a 404; error on anything else that failed', () => {
    expect(openingOf('error', null, appError(404, 'recipe_not_found'))).toBe(Opening.Missing);
    expect(openingOf('error', null, appError(500))).toBe(Opening.Error);
    expect(openingOf('error', null, appError(0))).toBe(Opening.Error);
    expect(openingOf('error', null, null)).toBe(Opening.Error);
  });
});

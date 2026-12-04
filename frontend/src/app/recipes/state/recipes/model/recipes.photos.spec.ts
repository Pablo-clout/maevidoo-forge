import { fitWithin, photoAddress, photoFailureOf } from './recipes.model';

const error = (status: number, code: string | null = null, fields: { field: string; code: string }[] = []) => ({ status, code, fields });

describe('photos of a recipe (model)', () => {
  it('the address of an image, by size', () => {
    expect(photoAddress(7, 12, 'full')).toBe('/api/recipes/7/photos/12?size=full');
    expect(photoAddress(7, 12, 'thumbnail')).toBe('/api/recipes/7/photos/12?size=thumbnail');
  });

  it('fits a picture within 1600 px on its longest side, never enlarging it', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(1600, 1600, 1600)).toEqual({ width: 1600, height: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(100_000, 10, 1600)).toEqual({ width: 1600, height: 1 });
  });

  it('one failure per case, chosen from the code', () => {
    expect(photoFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'unreadable' }]))).toBe('unreadable');
    expect(photoFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'format' }]))).toBe('format');
    expect(photoFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'required' }]))).toBe('format');
    expect(photoFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'too_long' }]))).toBe('tooLarge');
    expect(photoFailureOf(error(400, 'invalid_input', [{ field: 'photos', code: 'list_too_long' }]))).toBe('full');
    expect(photoFailureOf(error(404, 'photo_not_found'))).toBe('photoMissing');
    expect(photoFailureOf(error(404, 'recipe_not_found'))).toBe('recipeMissing');
    expect(photoFailureOf(error(0))).toBe('network');
    expect(photoFailureOf(error(502))).toBe('network');
    expect(photoFailureOf(error(504))).toBe('network');
    expect(photoFailureOf(error(500, 'internal_error'))).toBe('server');
    expect(photoFailureOf(error(400, 'unreadable_request'))).toBe('server');
    // a front proxy's 413 (body too large for it) has no JSON code: still « too heavy »
    expect(photoFailureOf(error(413))).toBe('tooLarge');
  });
});

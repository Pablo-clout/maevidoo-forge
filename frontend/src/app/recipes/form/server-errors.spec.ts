import { appError } from '@app/shared-state/core';
import { errorsOfFields } from './server-errors';

describe('errorsOfFields', () => {
  it('keeps the errors a field of the form shows: tags, each tag and the category too (recipes/T05 AC-10)', () => {
    const fields = [
      { field: 'title', code: 'required' },
      { field: 'category', code: 'format' },
      { field: 'tags', code: 'list_too_long' },
      { field: 'tags[3]', code: 'too_long' },
      { field: 'ingredients[2].name', code: 'format' },
      { field: 'steps[0].text', code: 'too_long' },
      { field: 'steps', code: 'list_empty' },
    ];
    expect(errorsOfFields(appError(400, 'invalid_input', fields))).toEqual(fields);
  });

  it('leaves out a field the form has not, an unknown code, and anything but a 400', () => {
    const fields = [
      { field: 'version', code: 'required' },
      { field: 'Idempotency-Key', code: 'format' },
      { field: 'category[0].name', code: 'format' },
      { field: 'tags[x]', code: 'too_long' },
      { field: 'title', code: 'shiny_new_code' },
    ];
    expect(errorsOfFields(appError(400, 'invalid_input', fields))).toEqual([]);
    expect(errorsOfFields(appError(409, 'stale_version', [{ field: 'title', code: 'required' }]))).toEqual([]);
  });
});

import { READING_TIMEOUT_MS, ReadingFailure, claudeMayRead, readingFailureOf } from './recipes.model';

const error = (status: number, code: string | null = null, fields: { field: string; code: string }[] = []) => ({ status, code, fields });

describe('reading a recipe on a photo (model)', () => {
  it('a picture refused before sending or by the API (400 on `file`) gives the same failures', () => {
    expect(readingFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'unreadable' }]))).toBe('unreadable');
    expect(readingFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'required' }]))).toBe('unreadable');
    expect(readingFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'format' }]))).toBe('format');
    expect(readingFailureOf(error(400, 'invalid_input', [{ field: 'file', code: 'too_long' }]))).toBe('tooLarge');
    expect(readingFailureOf(error(413))).toBe('tooLarge');
  });

  it('422 no recipe found, 503 not configured; every other answer is a failed reading', () => {
    expect(readingFailureOf(error(422, 'no_recipe_found'))).toBe('noRecipe');
    expect(readingFailureOf(error(503, 'reading_unavailable'))).toBe('unavailable');
    expect(readingFailureOf(error(502, 'reading_failed'))).toBe('failed');
    // a proxy's own 503 in plain text is not "not configured"
    expect(readingFailureOf(error(503))).toBe('failed');
    expect(readingFailureOf(error(0))).toBe('failed');
    expect(readingFailureOf(error(404))).toBe('failed');
    expect(readingFailureOf(error(500, 'internal_error'))).toBe('failed');
    expect(readingFailureOf(error(400, 'unreadable_request'))).toBe('failed');
  });

  it('Claude may read again what Ollama could not read; never a picture refused for itself', () => {
    const offered = (['unreadable', 'format', 'tooLarge', 'noRecipe', 'unavailable', 'failed'] as ReadingFailure[]).filter(claudeMayRead);
    expect(offered).toEqual(['noRecipe', 'unavailable', 'failed']);
  });

  it('the app waits for each reader its server timeout and 30 s: 150 s for Ollama, 120 s for Claude', () => {
    expect(READING_TIMEOUT_MS).toEqual({ ollama: 150_000, claude: 120_000 });
  });
});

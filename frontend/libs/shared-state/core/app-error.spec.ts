import { MALFORMED_ANSWER, malformedAnswer } from './app-error';

describe('malformedAnswer: the one rule for a 200 answer that is not the contract', () => {
  afterEach(() => vi.restoreAllMocks());

  it('logs it once with what was asked and what came, and is a server fault (500), never "no answer"', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const answer = { id: 'seven' };
    expect(malformedAnswer('GET /api/recipes/7', answer)).toEqual({ status: 500, code: MALFORMED_ANSWER, fields: [] });
    expect(MALFORMED_ANSWER).toBe('malformed_answer');
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toContain('GET /api/recipes/7');
    expect(log.mock.calls[0][1]).toBe(answer);
  });
});

import { appError } from './app-error';
import { failed, isLoading, resource, succeeded } from './resource';

describe('Resource', () => {
  it('passes from idle to loading to success, keeping no error', () => {
    const r = isLoading(resource<number[]>([]));
    expect(r).toEqual({ status: 'loading', value: [], error: null });
    expect(succeeded([1])).toEqual({ status: 'success', value: [1], error: null });
  });

  it('attaches the error only to the error status and keeps the last value', () => {
    const error = appError(500, 'internal_error');
    const r = failed(succeeded([1]), error);
    expect(r).toEqual({ status: 'error', value: [1], error });
    expect(isLoading(r).error).toBeNull();
  });
});

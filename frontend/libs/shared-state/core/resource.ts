import { AppError } from './app-error';

/** The status of one async resource: never "loading and failed at once". */
export type Status = 'idle' | 'loading' | 'success' | 'error';

/**
 * One async resource of a store: its value, its status, and the error attached only to `error`.
 * Use the functions below to move it from one status to the next.
 */
export type Resource<T> =
  | { readonly status: 'idle' | 'loading' | 'success'; readonly value: T; readonly error: null }
  | { readonly status: 'error'; readonly value: T; readonly error: AppError };

/** A resource that has not been asked for yet. */
export function resource<T>(value: T): Resource<T> {
  return { status: 'idle', value, error: null };
}

/** Loading; keeps the last value (a retry does not blank the screen). */
export function isLoading<T>(r: Resource<T>): Resource<T> {
  return { status: 'loading', value: r.value, error: null };
}

/** Loaded with this value. */
export function succeeded<T>(value: T): Resource<T> {
  return { status: 'success', value, error: null };
}

/** Failed; keeps the last value. */
export function failed<T>(r: Resource<T>, error: AppError): Resource<T> {
  return { status: 'error', value: r.value, error };
}

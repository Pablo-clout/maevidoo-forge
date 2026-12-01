/**
 * "Latest request wins": each call to `next()` aborts the previous request's signal and returns
 * a fresh one. After an await, a result whose signal is aborted is stale and must be dropped.
 */
export class LastWins {
  private current: AbortController | null = null;

  /** Aborts the request in flight, if any, and returns the signal of the new one. */
  next(): AbortSignal {
    this.current?.abort();
    this.current = new AbortController();
    return this.current.signal;
  }

  /** Aborts the request in flight, if any. */
  cancel(): void {
    this.current?.abort();
    this.current = null;
  }
}

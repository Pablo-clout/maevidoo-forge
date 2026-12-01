/**
 * "Latest request wins": each call to `suivant()` aborts the previous request's signal and returns
 * a fresh one. After an await, a result whose signal is aborted is stale and must be dropped.
 */
export class DernierGagnant {
  private courant: AbortController | null = null;

  /** Aborts the request in flight, if any, and returns the signal of the new one. */
  suivant(): AbortSignal {
    this.courant?.abort();
    this.courant = new AbortController();
    return this.courant.signal;
  }

  /** Aborts the request in flight, if any. */
  annuler(): void {
    this.courant?.abort();
    this.courant = null;
  }
}

import { Injectable, signal } from '@angular/core';

/** How long a confirmation stays on screen (AC: at least 5 s). */
export const ANNOUNCEMENT_DURATION_MS = 8000;

/**
 * App-wide confirmations ("Recipe deleted") shown and announced by the app shell in one fixed
 * place, so they survive a screen change. Holds a Transloco key, not a text.
 */
@Injectable({ providedIn: 'root' })
export class Announcer {
  private readonly currentKey = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The key of the confirmation shown, or null. */
  readonly key = this.currentKey.asReadonly();

  /** Shows and announces the text of `key` for `durationMs`. */
  announce(key: string, durationMs = ANNOUNCEMENT_DURATION_MS): void {
    clearTimeout(this.timer);
    this.currentKey.set(key);
    this.timer = setTimeout(() => this.currentKey.set(null), durationMs);
  }

  /** Hides the confirmation shown. */
  clear(): void {
    clearTimeout(this.timer);
    this.currentKey.set(null);
  }
}

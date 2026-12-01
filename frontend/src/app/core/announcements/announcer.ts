import { Injectable, signal } from '@angular/core';

/** How long a confirmation stays on screen (AC: at least 5 s). */
export const DUREE_Announcement_MS = 8000;

/**
 * App-wide confirmations ("Recipe deleted") shown and announced by the app shell in one fixed
 * place, so they survive a screen change. Holds a Transloco key, not a text.
 */
@Injectable({ providedIn: 'root' })
export class Announcer {
  private readonly keyCourante = signal<string | null>(null);
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  /** The key of the confirmation shown, or null. */
  readonly key = this.keyCourante.asReadonly();

  /** Shows and announces the text of `key` for `durationMs`. */
  announce(key: string, durationMs = DUREE_Announcement_MS): void {
    clearTimeout(this.minuteur);
    this.keyCourante.set(key);
    this.minuteur = setTimeout(() => this.keyCourante.set(null), durationMs);
  }

  /** Hides the confirmation shown. */
  effacer(): void {
    clearTimeout(this.minuteur);
    this.keyCourante.set(null);
  }
}

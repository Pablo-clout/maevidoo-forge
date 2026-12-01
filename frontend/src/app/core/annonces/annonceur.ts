import { Injectable, signal } from '@angular/core';

/** How long a confirmation stays on screen (AC: at least 5 s). */
export const DUREE_ANNONCE_MS = 8000;

/**
 * App-wide confirmations ("Recette supprimée") shown and announced by the app shell in one fixed
 * place, so they survive a screen change. Holds a Transloco key, not a text.
 */
@Injectable({ providedIn: 'root' })
export class Annonceur {
  private readonly cleCourante = signal<string | null>(null);
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  /** The key of the confirmation shown, or null. */
  readonly cle = this.cleCourante.asReadonly();

  /** Shows and announces the text of `cle` for `dureeMs`. */
  annoncer(cle: string, dureeMs = DUREE_ANNONCE_MS): void {
    clearTimeout(this.minuteur);
    this.cleCourante.set(cle);
    this.minuteur = setTimeout(() => this.cleCourante.set(null), dureeMs);
  }

  /** Hides the confirmation shown. */
  effacer(): void {
    clearTimeout(this.minuteur);
    this.cleCourante.set(null);
  }
}

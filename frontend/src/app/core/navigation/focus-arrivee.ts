import { DOCUMENT, Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

/** Route `data` flag: the screen puts the focus itself (e.g. on its first field). */
export const FOCUS_PAR_L_ECRAN = 'focusParLEcran';

const ATTENTE_MAX_MS = 10_000;

/**
 * After each screen change, moves the keyboard focus to the new screen's `<h1>` (so a screen
 * reader reads where the person arrived), waiting for it when the screen shows it once loaded.
 * Screens call `versLeTitre()` themselves after a retry replaced their content.
 */
@Injectable({ providedIn: 'root' })
export class FocusArrivee {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private observateur: MutationObserver | null = null;
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  /** Starts listening to navigations (called once by the app shell). */
  demarrer(): void {
    this.router.events.subscribe((evenement) => {
      if (!(evenement instanceof NavigationEnd)) return;
      let route = this.router.routerState.snapshot.root;
      while (route.firstChild) route = route.firstChild;
      if (route.data[FOCUS_PAR_L_ECRAN]) this.arreter();
      else this.versLeTitre();
    });
  }

  /** Focuses the `<h1>` of the main content now, or as soon as it appears. */
  versLeTitre(): void {
    this.arreter();
    if (this.focaliser()) return;
    const principal = this.document.querySelector('main') ?? this.document.body;
    this.observateur = new MutationObserver(() => this.focaliser() && this.arreter());
    this.observateur.observe(principal, { childList: true, subtree: true });
    this.minuteur = setTimeout(() => this.arreter(), ATTENTE_MAX_MS);
  }

  private focaliser(): boolean {
    // the main region's heading; any h1 when the screen is rendered without the app shell (specs)
    const titre = this.document.querySelector<HTMLElement>('main h1') ?? this.document.querySelector<HTMLElement>('h1');
    if (!titre) return false;
    if (!titre.hasAttribute('tabindex')) titre.setAttribute('tabindex', '-1');
    titre.focus();
    return true;
  }

  private arreter(): void {
    this.observateur?.disconnect();
    this.observateur = null;
    clearTimeout(this.minuteur);
  }
}

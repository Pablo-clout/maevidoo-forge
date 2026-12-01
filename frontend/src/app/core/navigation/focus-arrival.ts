import { DOCUMENT, Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

/** Route `data` flag: the screen puts the focus itself (e.g. on its first field). */
export const FOCUS_PAR_L_Screen = 'focusParLEcran';

const ATTENTE_MAX_MS = 10_000;

/**
 * After each screen change, moves the keyboard focus to the new screen's `<h1>` (so a screen
 * reader reads where the person arrived), waiting for it when the screen shows it once loaded.
 * Screens call `focusTitle()` themselves after a retry replaced their content.
 */
@Injectable({ providedIn: 'root' })
export class FocusArrival {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private observer: MutationObserver | null = null;
  private minuteur: ReturnType<typeof setTimeout> | undefined;

  /** Starts listening to navigations (called once by the app shell). */
  start(): void {
    this.router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      let route = this.router.routerState.snapshot.root;
      while (route.firstChild) route = route.firstChild;
      if (route.data[FOCUS_PAR_L_Screen]) this.stop();
      else this.focusTitle();
    });
  }

  /** Focuses the `<h1>` of the main content now, or as soon as it appears. */
  focusTitle(): void {
    this.stop();
    if (this.focus()) return;
    const main = this.document.querySelector('main') ?? this.document.body;
    this.observer = new MutationObserver(() => this.focus() && this.stop());
    this.observer.observe(main, { childList: true, subtree: true });
    this.minuteur = setTimeout(() => this.stop(), ATTENTE_MAX_MS);
  }

  private focus(): boolean {
    // the main region's heading; any h1 when the screen is rendered without the app shell (specs)
    const title = this.document.querySelector<HTMLElement>('main h1') ?? this.document.querySelector<HTMLElement>('h1');
    if (!title) return false;
    if (!title.hasAttribute('tabindex')) title.setAttribute('tabindex', '-1');
    title.focus();
    return true;
  }

  private stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    clearTimeout(this.minuteur);
  }
}

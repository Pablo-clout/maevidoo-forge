import { DOCUMENT, Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

/** Route `data` flag: the screen puts the focus itself (e.g. on its first field). */
export const FOCUS_BY_SCREEN = 'focusByScreen';

const WAIT_MAX_MS = 10_000;

/** The screen part of an address: without its query (`?…`) and fragment (`#…`). */
function pathOf(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

/**
 * After each screen change, moves the keyboard focus to the new screen's `<h1>` (so a screen
 * reader reads where the person arrived), waiting for it when the screen shows it once loaded.
 * Screens call `focusTitle()` themselves after a retry replaced their content. A navigation that
 * only changes the query (a search, a filter, a step written in the address) is not a screen change:
 * the focus stays where the person is typing or choosing.
 */
@Injectable({ providedIn: 'root' })
export class FocusArrival {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private observer: MutationObserver | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The path of the screen arrived on last, or null before the first navigation. */
  private path: string | null = null;

  /** Starts listening to navigations (called once by the app shell). */
  start(): void {
    this.router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const path = pathOf(event.urlAfterRedirects);
      if (path === this.path) return;
      this.path = path;
      let route = this.router.routerState.snapshot.root;
      while (route.firstChild) route = route.firstChild;
      if (route.data[FOCUS_BY_SCREEN]) this.stop();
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
    this.timer = setTimeout(() => this.stop(), WAIT_MAX_MS);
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
    clearTimeout(this.timer);
  }
}

import { DOCUMENT, Injectable, inject } from '@angular/core';
import { ScreenWake } from '../model/cooking.model';

/** The part of the browser's `WakeLockSentinel` used here. */
interface WakeLockSentinelLike {
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void): void;
}

/** The part of the browser's `navigator.wakeLock` used here. */
interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/**
 * Keeps the screen on while the kitchen mode is open — the only place that touches the browser's
 * Screen Wake Lock API (`navigator.wakeLock`); the rest of the app sees `hold` / `release` and a
 * `ScreenWake` state. The browser drops the lock when the page is hidden: it is asked again each
 * time the page comes back into view, until `release`; a lock the system takes back while the page
 * is in view is asked again at once. A device without the API, or a refusal,
 * reports `unavailable` — never an error.
 */
@Injectable()
export class ScreenWakeLock {
  private readonly document = inject(DOCUMENT);
  private wanted = false;
  private asking = false;
  private sentinel: WakeLockSentinelLike | null = null;
  private report: (state: ScreenWake) => void = () => undefined;
  private readonly onVisibility = () => {
    if (this.document.visibilityState === 'visible') void this.ask();
  };

  /**
   * Starts keeping the screen on (again whenever the page comes back into view) and reports each
   * outcome to `report`. Asking again while held changes nothing.
   */
  hold(report: (state: ScreenWake) => void): void {
    this.report = report;
    if (this.wanted) return;
    this.wanted = true;
    if (!this.api()) {
      report(ScreenWake.Unavailable);
      return;
    }
    this.document.addEventListener('visibilitychange', this.onVisibility);
    // a hidden page may not ask: it asks when it comes into view
    if (this.document.visibilityState !== 'hidden') void this.ask();
  }

  /** Lets the screen sleep again and stops asking; reports `off`. */
  release(): void {
    const wasWanted = this.wanted;
    this.wanted = false;
    this.document.removeEventListener('visibilitychange', this.onVisibility);
    const sentinel = this.sentinel;
    this.sentinel = null;
    if (sentinel) this.let(sentinel);
    if (wasWanted) this.report(ScreenWake.Off);
  }

  private api(): WakeLockLike | null {
    const navigator = this.document.defaultView?.navigator as (Navigator & { wakeLock?: WakeLockLike }) | undefined;
    return navigator?.wakeLock ?? null;
  }

  private async ask(): Promise<void> {
    const api = this.api();
    if (!api || !this.wanted || this.sentinel || this.asking) return;
    this.asking = true;
    try {
      const sentinel = await api.request('screen');
      if (!this.wanted) {
        // the kitchen mode was left while the browser answered
        this.let(sentinel);
        return;
      }
      this.sentinel = sentinel;
      // the browser releases it when the page is hidden (asked again on return), or the system
      // takes it back while the page is in view (battery saver): then it is asked again at once,
      // and a refusal reports `unavailable`
      sentinel.addEventListener('release', () => {
        if (this.sentinel !== sentinel) return;
        this.sentinel = null;
        if (this.document.visibilityState === 'visible') void this.ask();
      });
      this.report(ScreenWake.Held);
    } catch {
      // refused (battery saver, policy, page not in view): the kitchen mode works without it
      if (this.wanted) this.report(ScreenWake.Unavailable);
    } finally {
      this.asking = false;
    }
  }

  private let(sentinel: WakeLockSentinelLike): void {
    sentinel.release().then(
      () => undefined,
      // already released by the browser (page hidden): nothing is left to let go
      () => undefined,
    );
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  input,
  signal,
} from '@angular/core';

/** The bar stays fixed to the bottom only while it takes at most this share of the visible height. */
export const MAX_STICKY_BAR_RATIO = 0.25;

/**
 * The screen's action bar, kept at the bottom of the screen within reach of the thumb (sticky:
 * it never covers the end of the content). Projected: an optional message (`[bar-message]`)
 * above the buttons, then the buttons. While sticky, its height is published as `--height-bar`
 * on the root, so the page scrolls a focused field above it (`scroll-padding-bottom` in libs/styles).
 * When it would take more than a quarter of the visible height (large text, keyboard open, a long
 * message) it stops being sticky and sits at the end of the page, so it never covers the screen.
 * `oneRow`: the buttons share one row at every width (they shrink rather than wrap), aligned at the
 * end — for a bar of two short, frequent actions that must stay low (Previous / Next).
 */
@Component({
  selector: 'ui-bar-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.in-flow]': 'inFlow()', '[class.one-row]': 'oneRow()' },
  template: `<div class="column">
    <ng-content select="[bar-message]" />
    <div class="buttons"><ng-content /></div>
  </div>`,
  styleUrl: './action-bar.css',
})
export class UiBarActions implements OnDestroy {
  /** Keep the buttons on one row, never wrapped onto a second one. */
  readonly oneRow = input(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly root = this.document.documentElement;
  /** True when the bar sits in the page flow instead of sticking to the bottom. */
  protected readonly inFlow = signal(false);
  private observer: ResizeObserver | undefined;
  private readonly measure = () => this.adjust();

  constructor() {
    afterNextRender(() => {
      const window = this.document.defaultView;
      if (!window || typeof ResizeObserver === 'undefined') return;
      this.observer = new ResizeObserver(this.measure);
      this.observer.observe(this.host.nativeElement);
      window.visualViewport?.addEventListener('resize', this.measure);
      window.addEventListener('resize', this.measure);
      this.adjust();
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    const window = this.document.defaultView;
    window?.visualViewport?.removeEventListener('resize', this.measure);
    window?.removeEventListener('resize', this.measure);
    this.root.style.removeProperty('--height-bar');
  }

  private adjust(): void {
    const window = this.document.defaultView;
    if (!window) return;
    const height = this.host.nativeElement.offsetHeight;
    const visible = window.visualViewport?.height ?? window.innerHeight;
    const inFlow = height > visible * MAX_STICKY_BAR_RATIO;
    this.inFlow.set(inFlow);
    if (inFlow) this.root.style.removeProperty('--height-bar');
    else this.root.style.setProperty('--height-bar', `${Math.ceil(height)}px`);
  }
}

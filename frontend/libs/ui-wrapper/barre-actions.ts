import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';

/** The bar stays fixed to the bottom only while it takes at most this share of the visible height. */
export const PART_MAX_BARRE_COLLANTE = 0.25;

/**
 * The screen's action bar, kept at the bottom of the screen within reach of the thumb (sticky:
 * it never covers the end of the content). Projected: an optional message (`[barre-message]`)
 * above the buttons, then the buttons. While sticky, its height is published as `--hauteur-barre`
 * on the root, so the page scrolls a focused field above it (`scroll-padding-bottom` in libs/styles).
 * When it would take more than a quarter of the visible height (large text, keyboard open, a long
 * message) it stops being sticky and sits at the end of the page, so it never covers the screen.
 */
@Component({
  selector: 'ui-barre-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.en-flux]': 'enFlux()' },
  template: `<div class="colonne">
    <ng-content select="[barre-message]" />
    <div class="boutons"><ng-content /></div>
  </div>`,
  styleUrl: './barre-actions.css',
})
export class UiBarreActions implements OnDestroy {
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly racine = this.document.documentElement;
  /** True when the bar sits in the page flow instead of sticking to the bottom. */
  protected readonly enFlux = signal(false);
  private observateur: ResizeObserver | undefined;
  private readonly mesurer = () => this.ajuster();

  constructor() {
    afterNextRender(() => {
      const fenetre = this.document.defaultView;
      if (!fenetre || typeof ResizeObserver === 'undefined') return;
      this.observateur = new ResizeObserver(this.mesurer);
      this.observateur.observe(this.hote.nativeElement);
      fenetre.visualViewport?.addEventListener('resize', this.mesurer);
      fenetre.addEventListener('resize', this.mesurer);
      this.ajuster();
    });
  }

  ngOnDestroy(): void {
    this.observateur?.disconnect();
    const fenetre = this.document.defaultView;
    fenetre?.visualViewport?.removeEventListener('resize', this.mesurer);
    fenetre?.removeEventListener('resize', this.mesurer);
    this.racine.style.removeProperty('--hauteur-barre');
  }

  private ajuster(): void {
    const fenetre = this.document.defaultView;
    if (!fenetre) return;
    const hauteur = this.hote.nativeElement.offsetHeight;
    const visible = fenetre.visualViewport?.height ?? fenetre.innerHeight;
    const enFlux = hauteur > visible * PART_MAX_BARRE_COLLANTE;
    this.enFlux.set(enFlux);
    if (enFlux) this.racine.style.removeProperty('--hauteur-barre');
    else this.racine.style.setProperty('--hauteur-barre', `${Math.ceil(hauteur)}px`);
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
} from '@angular/core';

/**
 * The screen's action bar, kept at the bottom of the screen within reach of the thumb (sticky:
 * it never covers the end of the content). Projected: an optional message (`[barre-message]`)
 * above the buttons, then the buttons. Its height is published as `--hauteur-barre` on the root,
 * so the page scrolls a focused field above it (see `scroll-padding-bottom` in libs/styles).
 */
@Component({
  selector: 'ui-barre-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="colonne">
    <ng-content select="[barre-message]" />
    <div class="boutons"><ng-content /></div>
  </div>`,
  styleUrl: './barre-actions.css',
})
export class UiBarreActions implements OnDestroy {
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly racine = inject(DOCUMENT).documentElement;
  private observateur: ResizeObserver | undefined;

  constructor() {
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      this.observateur = new ResizeObserver(([entree]) =>
        this.racine.style.setProperty('--hauteur-barre', `${Math.ceil(entree.borderBoxSize?.[0]?.blockSize ?? this.hote.nativeElement.offsetHeight)}px`),
      );
      this.observateur.observe(this.hote.nativeElement);
    });
  }

  ngOnDestroy(): void {
    this.observateur?.disconnect();
    this.racine.style.removeProperty('--hauteur-barre');
  }
}

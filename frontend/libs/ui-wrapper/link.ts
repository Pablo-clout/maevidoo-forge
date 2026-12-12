import { Location, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

/**
 * Look of a link: plain text, a back link (with an arrow), shaped like a button, a whole card, or a
 * chip (a short filter; `current` shows and announces the one in force).
 */
export type LinkVariant = 'text' | 'back' | 'main' | 'secondary' | 'card' | 'chip';

/** Query parameters of a link; null removes one from the address, a list repeats it. */
export type LinkQuery = Readonly<Record<string, string | readonly string[] | null>>;

/** In-app link wrapper (router navigation). The label is projected. */
@Component({
  selector: 'ui-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgTemplateOutlet],
  host: { '[class.full-width]': 'fullWidth()' },
  // one anchor or the other, never both: the projected label has a single place
  template: `<ng-template #label><ng-content /></ng-template>
    @if (historyBack()) {
      <a
        #link
        [attr.href]="backHref()"
        [class]="'link link--' + variant()"
        [attr.aria-current]="current() ? 'true' : null"
        (click)="goBack($event)"
        ><ng-container [ngTemplateOutlet]="label"
      /></a>
    } @else {
      <a
        #link
        [routerLink]="to()"
        [queryParams]="query()"
        [replaceUrl]="replaceUrl()"
        [class]="'link link--' + variant()"
        [attr.aria-current]="current() ? 'true' : null"
        ><ng-container [ngTemplateOutlet]="label"
      /></a>
    }`,
  styleUrl: './link.css',
})
export class UiLink {
  /** Target route, as `routerLink` takes it. */
  readonly to = input.required<string | readonly (string | number)[]>();
  readonly variant = input<LinkVariant>('text');
  readonly fullWidth = input(false);
  /** Query parameters of the target (`?tag=…`); none by default. */
  readonly query = input<LinkQuery | null>(null);
  /** The link points where the person already is (the filter in force). */
  readonly current = input(false);
  /**
   * The target takes the place of the current page in the history (the phone's Back does not come
   * back to it): for a link that leaves a screen one should not return to, such as the kitchen mode.
   */
  readonly replaceUrl = input(false);
  /**
   * The target is the page just before this one in the history: a click goes back to it (as the
   * browser's Back does) instead of opening it again, so the history does not hold it twice. The link
   * keeps its address (a new tab, a copied link). Set it only when the target is known to be the
   * previous page — otherwise Back would lead elsewhere.
   */
  readonly historyBack = input(false);

  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly route = inject(ActivatedRoute, { optional: true });
  /** The address of the target, for the link that goes back in the history. */
  protected readonly backHref = computed(() => {
    if (!this.historyBack()) return null;
    const to = this.to();
    const tree = this.router.createUrlTree(typeof to === 'string' ? [to] : to, {
      relativeTo: this.route,
      queryParams: this.query(),
    });
    return this.location.prepareExternalUrl(this.router.serializeUrl(tree));
  });

  private readonly link = viewChild.required<ElementRef<HTMLAnchorElement>>('link');

  /** Moves the keyboard focus to the link. */
  focus(): void {
    this.link().nativeElement.focus();
  }

  /** A plain click goes back in the history; a click meant for a new tab or window keeps the address. */
  protected goBack(event: MouseEvent): void {
    if (event.button !== 0 || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    this.location.back();
  }
}

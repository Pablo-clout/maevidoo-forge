import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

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
  imports: [RouterLink],
  host: { '[class.full-width]': 'fullWidth()' },
  template: `<a
    #link
    [routerLink]="to()"
    [queryParams]="query()"
    [replaceUrl]="replaceUrl()"
    [class]="'link link--' + variant()"
    [attr.aria-current]="current() ? 'true' : null"
    ><ng-content
  /></a>`,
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

  private readonly link = viewChild.required<ElementRef<HTMLAnchorElement>>('link');

  /** Moves the keyboard focus to the link. */
  focus(): void {
    this.link().nativeElement.focus();
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Look of a link: plain text, a back link (with an arrow), shaped like a button, or a whole card. */
export type LinkVariant = 'text' | 'back' | 'main' | 'secondary' | 'card';

/** In-app link wrapper (router navigation). The label is projected. */
@Component({
  selector: 'ui-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { '[class.full-width]': 'fullWidth()' },
  template: `<a #link [routerLink]="to()" [class]="'link link--' + variant()"><ng-content /></a>`,
  styleUrl: './link.css',
})
export class UiLink {
  /** Target route, as `routerLink` takes it. */
  readonly to = input.required<string | readonly (string | number)[]>();
  readonly variant = input<LinkVariant>('text');
  readonly fullWidth = input(false);

  private readonly link = viewChild.required<ElementRef<HTMLAnchorElement>>('link');

  /** Moves the keyboard focus to the link. */
  focus(): void {
    this.link().nativeElement.focus();
  }
}

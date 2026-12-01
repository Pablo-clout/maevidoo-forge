import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Look of a link: plain text, a back link (with an arrow), shaped like a button, or a whole card. */
export type VarianteLien = 'texte' | 'retour' | 'principal' | 'secondaire' | 'carte';

/** In-app link wrapper (router navigation). The label is projected. */
@Component({
  selector: 'ui-lien',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { '[class.pleine-largeur]': 'pleineLargeur()' },
  template: `<a #lien [routerLink]="vers()" [class]="'lien lien--' + variante()"
    >@if (variante() === 'retour') {<span class="fleche" aria-hidden="true">←</span>}<ng-content
  /></a>`,
  styleUrl: './lien.css',
})
export class UiLien {
  /** Target route, as `routerLink` takes it. */
  readonly vers = input.required<string | readonly (string | number)[]>();
  readonly variante = input<VarianteLien>('texte');
  readonly pleineLargeur = input(false);

  private readonly lien = viewChild.required<ElementRef<HTMLAnchorElement>>('lien');

  /** Moves the keyboard focus to the link. */
  focus(): void {
    this.lien().nativeElement.focus();
  }
}

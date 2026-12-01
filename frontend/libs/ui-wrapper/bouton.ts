import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

/** Look of a button: one `principal` per view; `danger` for a destructive action. */
export type VarianteBouton = 'principal' | 'secondaire' | 'danger' | 'discret';

/**
 * Button wrapper over a native `<button>` (no component framework). The label is projected.
 * `occupe` (busy) and `desactive` use `aria-disabled` rather than `disabled`, so a focused button
 * keeps its focus while the action runs; presses are ignored meanwhile (no double send).
 * Use `nomAccessible` when the visible label alone does not say what the button acts on.
 */
@Component({
  selector: 'ui-bouton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.pleine-largeur]': 'pleineLargeur()' },
  template: `<button
    #bouton
    type="button"
    [class]="'bouton bouton--' + variante()"
    [attr.aria-label]="nomAccessible() ?? null"
    [attr.aria-disabled]="desactive() || occupe() ? 'true' : null"
    [attr.aria-busy]="occupe() ? 'true' : null"
    (click)="presser($event)"
  >
    <ng-content />
  </button>`,
  styleUrl: './bouton.css',
})
export class UiBouton {
  readonly variante = input<VarianteBouton>('secondaire');
  readonly desactive = input(false);
  readonly occupe = input(false);
  readonly nomAccessible = input<string>();
  readonly pleineLargeur = input(false);
  /** Emitted on a press, never while `desactive` or `occupe`. */
  readonly appui = output<void>();

  private readonly bouton = viewChild.required<ElementRef<HTMLButtonElement>>('bouton');

  /** Moves the keyboard focus to the button. */
  focus(): void {
    this.bouton().nativeElement.focus();
  }

  protected presser(evenement: MouseEvent): void {
    if (this.desactive() || this.occupe()) {
      evenement.preventDefault();
      return;
    }
    this.appui.emit();
  }
}

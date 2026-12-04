import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

/**
 * Look of a button: one `main` per view; `danger` for a destructive action; `card` for a whole block
 * of text that opens something (an item of a list: its lines may wrap, aligned to the start);
 * `picture` for an image that opens something (a thumbnail): the projected image fills the button,
 * edge to edge — give the button an `accessibleName`, the image an empty `alt`.
 */
export type ButtonVariant = 'main' | 'secondary' | 'danger' | 'subtle' | 'card' | 'picture';

/**
 * Height of a button: `regular` (48 px target), `large` (56 px, pressed often with a busy hand) or
 * `compact` (48 px with narrow side padding: two short choices side by side on a 320 px phone).
 */
export type ButtonSize = 'regular' | 'large' | 'compact';

/**
 * Button wrapper over a native `<button>` (no component framework). The label is projected.
 * `busy` (busy) and `disabled` use `aria-disabled` rather than `disabled`, so a focused button
 * keeps its focus while the action runs; presses are ignored meanwhile (no double send).
 * Use `accessibleName` when the visible label alone does not say what the button acts on.
 * `pressed` makes it a toggle (`aria-pressed`): one of a set of choices, the one in force shown (tint and
 * border, on the `secondary` and `card` looks) and announced as pressed; left out (null), a plain action.
 */
@Component({
  selector: 'ui-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.full-width]': 'fullWidth()' },
  template: `<button
    #button
    type="button"
    [class]="'button button--' + variant() + ' button--' + size()"
    [attr.aria-label]="accessibleName() ?? null"
    [attr.aria-disabled]="disabled() || busy() ? 'true' : null"
    [attr.aria-busy]="busy() ? 'true' : null"
    [attr.aria-pressed]="pressed() === null ? null : pressed() ? 'true' : 'false'"
    (click)="onClick($event)"
  >
    <ng-content />
  </button>`,
  styleUrl: './button.css',
})
export class UiButton {
  readonly variant = input<ButtonVariant>('secondary');
  readonly size = input<ButtonSize>('regular');
  readonly disabled = input(false);
  readonly busy = input(false);
  readonly accessibleName = input<string>();
  readonly fullWidth = input(false);
  /** A toggle: true = in force, false = not; null = a plain button. */
  readonly pressed = input<boolean | null>(null);
  /** Emitted on a press, never while `disabled` or `busy`. */
  readonly press = output<void>();

  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');

  /** Moves the keyboard focus to the button. */
  focus(): void {
    this.button().nativeElement.focus();
  }

  protected onClick(event: MouseEvent): void {
    if (this.disabled() || this.busy()) {
      event.preventDefault();
      return;
    }
    this.press.emit();
  }
}

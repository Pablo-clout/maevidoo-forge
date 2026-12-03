import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

/** Look of a button: one `main` per view; `danger` for a destructive action. */
export type ButtonVariant = 'main' | 'secondary' | 'danger' | 'subtle';

/** Height of a button: `regular` (48 px target) or `large` (56 px, pressed often with a busy hand). */
export type ButtonSize = 'regular' | 'large';

/**
 * Button wrapper over a native `<button>` (no component framework). The label is projected.
 * `busy` (busy) and `disabled` use `aria-disabled` rather than `disabled`, so a focused button
 * keeps its focus while the action runs; presses are ignored meanwhile (no double send).
 * Use `accessibleName` when the visible label alone does not say what the button acts on.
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

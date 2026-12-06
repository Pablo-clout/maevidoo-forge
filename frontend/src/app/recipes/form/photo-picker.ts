import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';
import { ButtonVariant, UiButton } from '@app/ui-wrapper';

/**
 * A button that opens the phone's own picture picker (camera or gallery: `accept="image/*"`, no
 * `capture`, so the phone offers both), and emits the picture chosen. With `confirmFirst`, a press
 * emits `confirm` instead and the parent calls `open()` once the person agreed — still within the
 * press, since a browser opens its picker only on one. The label is projected.
 */
@Component({
  selector: 'app-photo-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton],
  host: { '[class.full-width]': 'fullWidth()' },
  template: `
    <ui-button #button [variant]="variant()" [fullWidth]="fullWidth()" [busy]="busy()" [disabled]="disabled()" (press)="pressed()"
      ><ng-content
    /></ui-button>
    <!-- no wrapper exists for a file control: the button above opens it -->
    <input #file type="file" accept="image/*" hidden tabindex="-1" (change)="pick(file)" />
  `,
})
export class PhotoPicker {
  readonly variant = input<ButtonVariant>('secondary');
  readonly fullWidth = input(false);
  /** Something runs (a reading): presses are ignored, the button says it is busy. */
  readonly busy = input(false);
  readonly disabled = input(false);
  /** A press asks the parent first (`confirm`) rather than opening the picker. */
  readonly confirmFirst = input(false);
  /** A picture was chosen in the phone's picker. */
  readonly picked = output<File>();
  /** The button was pressed while `confirmFirst`: the parent asks, then calls `open()`. */
  readonly confirm = output<void>();

  private readonly button = viewChild.required<UiButton>('button');
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');

  /** Opens the phone's picker; call it within a press. */
  open(): void {
    this.fileInput().nativeElement.click();
  }

  /** Moves the keyboard focus to the button. */
  focus(): void {
    this.button().focus();
  }

  protected pressed(): void {
    if (this.confirmFirst()) this.confirm.emit();
    else this.open();
  }

  protected pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    // emptied, so that choosing the same picture again (a retry) is seen as a change
    input.value = '';
    if (file) this.picked.emit(file);
  }
}

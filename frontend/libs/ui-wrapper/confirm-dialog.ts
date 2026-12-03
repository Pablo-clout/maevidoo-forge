import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { UiButton, ButtonVariant } from './button';
import { closeModal, openModal } from './modal';

let next = 0;

/**
 * Confirmation dialog over a native modal `<dialog>`: the rest of the page is inert while it is
 * open, so focus stays inside. It opens with the focus on the cancel button; Escape cancels;
 * on close the focus goes back to the element that had it before (the opener).
 * Open and close it with `open`; it never closes itself — the parent sets `open` to false.
 */
@Component({
  selector: 'ui-dialog-confirmation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton],
  template: `
    <dialog
      #dialog
      class="dialog"
      [attr.aria-labelledby]="id + '-title'"
      [attr.aria-describedby]="text() ? id + '-text' : null"
      (cancel)="escape($event)"
    >
      <h2 class="title" [id]="id + '-title'">{{ title() }}</h2>
      @if (text()) {
        <p class="text" [id]="id + '-text'">{{ text() }}</p>
      }
      <div class="actions">
        <ui-button #cancellation [fullWidth]="true" (press)="dismiss.emit()">{{ labelCancel() }}</ui-button>
        <ui-button
          [fullWidth]="true"
          [variant]="variant()"
          [busy]="busy()"
          (press)="confirm.emit()"
          >{{ labelConfirm() }}</ui-button
        >
      </div>
    </dialog>
  `,
  styleUrl: './confirm-dialog.css',
})
export class UiDialogConfirmation {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly text = input<string>();
  readonly labelCancel = input.required<string>();
  readonly labelConfirm = input.required<string>();
  readonly variant = input<ButtonVariant>('main');
  /** While the confirmed action runs: a second press does nothing. */
  readonly busy = input(false);
  readonly dismiss = output<void>();
  readonly confirm = output<void>();

  protected readonly id = `ui-dialog-${++next}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly cancellation = viewChild.required<UiButton>('cancellation');
  private opener: HTMLElement | null = null;

  constructor() {
    // effect: keeps the native <dialog> (a DOM state Angular does not bind) in step with `open`.
    effect(() => {
      const open = this.open();
      untracked(() => (open ? this.openDialog() : this.close()));
    });
  }

  private openDialog(): void {
    const opener = openModal(this.dialog().nativeElement, () => this.cancellation().focus());
    if (opener) this.opener = opener;
  }

  private close(): void {
    closeModal(this.dialog().nativeElement, this.opener);
    this.opener = null;
  }

  protected escape(event: Event): void {
    // The parent decides: Escape means "cancel", the dialog stays open until `open` is false.
    event.preventDefault();
    this.dismiss.emit();
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, untracked, viewChild } from '@angular/core';
import { UiButton } from './button';
import { closeModal, openModal } from './modal';

let next = 0;

/**
 * A modal panel over a native `<dialog>` that shows projected content (a list to look at, a few
 * controls) without leaving the screen: a title, the content (it scrolls when long), and one large
 * close button at the bottom, within reach of the thumb. The rest of the page is inert while it is
 * open. It opens with the focus on the close button; Escape or the button emits `dismiss`; on close
 * the focus goes back to the element that opened it. It never closes itself — the parent sets `open`
 * to false. For a yes/no question, use `ui-dialog-confirmation`.
 */
@Component({
  selector: 'ui-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton],
  template: `
    <dialog #dialog class="dialog" [attr.aria-labelledby]="id + '-title'" (cancel)="escape($event)">
      <h2 class="title" [id]="id + '-title'"><span class="title__text">{{ title() }}</span></h2>
      <div class="body"><ng-content /></div>
      <div class="actions">
        <ui-button #closing size="large" [fullWidth]="true" (press)="dismiss.emit()">{{ labelClose() }}</ui-button>
      </div>
    </dialog>
  `,
  styleUrl: './dialog.css',
})
export class UiDialog {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly labelClose = input.required<string>();
  /** The close button was pressed, or Escape. */
  readonly dismiss = output<void>();

  protected readonly id = `ui-panel-${++next}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly closing = viewChild.required<UiButton>('closing');
  private opener: HTMLElement | null = null;

  constructor() {
    // effect: keeps the native <dialog> (a DOM state Angular does not bind) in step with `open`.
    effect(() => {
      const open = this.open();
      untracked(() => {
        const dialog = this.dialog().nativeElement;
        if (open) {
          const opener = openModal(dialog, () => this.closing().focus());
          if (opener) this.opener = opener;
        } else {
          closeModal(dialog, this.opener);
          this.opener = null;
        }
      });
    });
  }

  protected escape(event: Event): void {
    // The parent decides: the panel stays open until `open` is false.
    event.preventDefault();
    this.dismiss.emit();
  }
}

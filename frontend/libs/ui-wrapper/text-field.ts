import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core';

/** Which keyboard a phone opens: plain text, digits only, or digits with a decimal separator. */
export type ModeInput = 'text' | 'numeric' | 'decimal';

let next = 0;

/**
 * Text field wrapper: a label, a native `<input>` (or `<textarea>` when `multiline`), and its
 * error message under it, tied to the control (`aria-describedby`, `aria-invalid`).
 * The value is two-way (`[(value)]`). No `maxlength`: limits are checked by the form, which says
 * what is wrong instead of silently cutting the text.
 */
@Component({
  selector: 'ui-field-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="label" [for]="id">{{ label() }}</label>
    @if (multiline()) {
      <textarea
        #control
        class="control control--multiline"
        [id]="id"
        [rows]="lines()"
        [value]="value()"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="error() ? idError : null"
        (input)="type($event)"
        (focus)="montrerEnEntier($event)"
      ></textarea>
    } @else {
      <input
        #control
        class="control"
        type="text"
        [id]="id"
        [value]="value()"
        [attr.inputmode]="inputMode()"
        [attr.autocomplete]="'off'"
        [attr.enterkeyhint]="'next'"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="error() ? idError : null"
        (input)="type($event)"
      />
    }
    @if (error(); as text) {
      <p class="error" [id]="idError">
        <span class="error__icone" aria-hidden="true">!</span><span>{{ text }}</span>
      </p>
    }
  `,
  host: { '[class.compact]': 'compact()' },
  styleUrl: './text-field.css',
})
export class UiFieldText {
  readonly label = input.required<string>();
  readonly value = model('');
  /** The message shown under the field, already translated; null = valid. */
  readonly error = input<string | null>(null);
  readonly multiline = input(false);
  readonly lines = input(3);
  readonly inputMode = input<ModeInput>('text');
  /** A narrow field (a quantity, a unit) that sits beside another one. */
  readonly compact = input(false);

  protected readonly id = `ui-field-${++next}`;
  protected readonly idError = `${this.id}-error`;

  private readonly control = viewChild.required<ElementRef<HTMLInputElement | HTMLTextAreaElement>>('control');

  /** Moves the keyboard focus into the field. */
  focus(): void {
    this.control().nativeElement.focus();
  }

  /**
   * A tall field (a step) whose top is visible is not scrolled by the browser: bring all of it above
   * the action bar (`scroll-padding-bottom`), without moving when it is already in view.
   */
  protected montrerEnEntier(event: FocusEvent): void {
    const control = event.target as HTMLElement;
    if (typeof control.scrollIntoView === 'function') control.scrollIntoView({ block: 'nearest' });
  }

  protected type(event: Event): void {
    this.value.set((event.target as HTMLInputElement | HTMLTextAreaElement).value);
  }
}

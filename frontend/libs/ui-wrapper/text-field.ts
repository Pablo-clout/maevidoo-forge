import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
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
        [attr.aria-describedby]="describedBy()"
        (input)="type($event)"
        (focus)="showWhole($event)"
      ></textarea>
    } @else {
      <input
        #control
        class="control"
        [type]="search() ? 'search' : 'text'"
        [id]="id"
        [value]="value()"
        [attr.inputmode]="inputMode()"
        [attr.autocomplete]="'off'"
        [attr.enterkeyhint]="search() ? 'search' : 'next'"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (input)="type($event)"
      />
    }
    @if (hint(); as text) {
      <p class="hint" [id]="idHint">{{ text }}</p>
    }
    @if (error(); as text) {
      <p class="error" [id]="idError">
        <span class="error__icon" aria-hidden="true">!</span><span>{{ text }}</span>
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
  /** A search box: the phone keyboard shows "Search" and the field can be cleared. */
  readonly search = input(false);
  /** A short help under the label (already translated), read with the field. */
  readonly hint = input<string | null>(null);

  protected readonly id = `ui-field-${++next}`;
  protected readonly idError = `${this.id}-error`;
  protected readonly idHint = `${this.id}-hint`;
  protected readonly describedBy = computed(
    () => [this.hint() ? this.idHint : null, this.error() ? this.idError : null].filter(Boolean).join(' ') || null,
  );

  private readonly control = viewChild.required<ElementRef<HTMLInputElement | HTMLTextAreaElement>>('control');

  /** Moves the keyboard focus into the field. */
  focus(): void {
    this.control().nativeElement.focus();
  }

  /**
   * A tall field (a step) whose top is visible is not scrolled by the browser: bring all of it above
   * the action bar (`scroll-padding-bottom`), without moving when it is already in view.
   */
  protected showWhole(event: FocusEvent): void {
    const control = event.target as HTMLElement;
    if (typeof control.scrollIntoView === 'function') control.scrollIntoView({ block: 'nearest' });
  }

  protected type(event: Event): void {
    this.value.set((event.target as HTMLInputElement | HTMLTextAreaElement).value);
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, input, model, viewChild } from '@angular/core';

/** One choice of a select field: the value kept and its label (already translated). */
export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

let next = 0;

/**
 * Select field wrapper: a label, a native `<select>` (the phone opens its own picker, easy with one
 * hand), and its error message under it, tied to the control. The value is two-way (`[(value)]`).
 */
@Component({
  selector: 'ui-field-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="label" [for]="id">{{ label() }}</label>
    <select
      #control
      class="control"
      [id]="id"
      [attr.aria-invalid]="error() ? 'true' : null"
      [attr.aria-describedby]="error() ? idError : null"
      (change)="choose($event)"
    >
      @for (option of options(); track option.value) {
        <option [value]="option.value" [selected]="option.value === value()">{{ option.label }}</option>
      }
    </select>
    @if (error(); as text) {
      <p class="error" [id]="idError">
        <span class="error__icon" aria-hidden="true">!</span><span>{{ text }}</span>
      </p>
    }
  `,
  styleUrl: './text-field.css',
})
export class UiFieldSelect {
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly value = model('');
  /** The message shown under the field, already translated; null = valid. */
  readonly error = input<string | null>(null);

  protected readonly id = `ui-select-${++next}`;
  protected readonly idError = `${this.id}-error`;

  private readonly control = viewChild.required<ElementRef<HTMLSelectElement>>('control');

  /** Moves the keyboard focus into the field. */
  focus(): void {
    this.control().nativeElement.focus();
  }

  protected choose(event: Event): void {
    this.value.set((event.target as HTMLSelectElement).value);
  }
}

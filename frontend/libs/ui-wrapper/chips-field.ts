import { ChangeDetectionStrategy, Component, ElementRef, computed, input, model, output, signal, viewChild } from '@angular/core';

let next = 0;

/** An option of the list under the field: a suggestion, or the text typed (to add it as a new value). */
interface Option {
  readonly value: string;
  readonly label: string;
}

/**
 * Chips field with suggestions (ARIA combobox): the values chosen are chips with a remove button,
 * the text typed asks for suggestions (`typed`), shown in a list under the field.
 * Keyboard: ↓/↑ move in the list, Enter picks the option (or adds the text when `allowNew`),
 * a comma adds the text too, Escape closes the list, Backspace in an empty field removes the last chip.
 * The options are never tabbed to: the field keeps the focus and points at the active one
 * (`aria-activedescendant`), as the ARIA combobox pattern asks.
 * Every text comes from the caller (labels already translated). Values are two-way (`[(values)]`).
 */
@Component({
  selector: 'ui-field-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="label" [for]="id">{{ label() }}</label>
    @if (values().length > 0) {
      <ul class="chips" [attr.aria-label]="label()">
        @for (value of values(); track value) {
          <li class="chip">
            <span>{{ value }}</span>
            <button type="button" class="chip__remove" [attr.aria-label]="removeLabel()(value)" (click)="remove(value)">
              <span aria-hidden="true">×</span>
            </button>
          </li>
        }
      </ul>
    }
    <div class="combo">
      <input
        #control
        class="control"
        type="text"
        role="combobox"
        autocomplete="off"
        [attr.enterkeyhint]="allowNew() ? 'enter' : 'search'"
        [id]="id"
        [value]="text()"
        aria-autocomplete="list"
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="idList"
        [attr.aria-activedescendant]="open() && active() >= 0 ? idOption + active() : null"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (input)="type($event)"
        (keydown)="key($event)"
        (focus)="focused.set(true)"
        (blur)="focused.set(false)"
      />
      <ul class="options" role="listbox" [id]="idList" [attr.aria-label]="label()" [hidden]="!open()">
        @for (option of options(); track option.value; let i = $index) {
          <li
            class="option"
            role="option"
            [id]="idOption + i"
            [attr.aria-selected]="i === active()"
            tabindex="-1"
            (mousedown)="$event.preventDefault()"
            (click)="pick(option.value)"
            (keyup.enter)="pick(option.value)"
          >
            {{ option.label }}
          </li>
        }
      </ul>
    </div>
    @if (hint(); as hintText) {
      <p class="hint" [id]="idHint">{{ hintText }}</p>
    }
    @if (error(); as errorText) {
      <p class="error" [id]="idError">
        <span class="error__icon" aria-hidden="true">!</span><span>{{ errorText }}</span>
      </p>
    }
  `,
  styleUrls: ['./text-field.css', './chips-field.css'],
})
export class UiFieldChips {
  readonly label = input.required<string>();
  /** The values chosen, in order. */
  readonly values = model<readonly string[]>([]);
  /** The suggestions for the text typed (the caller asks for them on `typed`). */
  readonly suggestions = input<readonly string[]>([]);
  /** Whether a text that is no suggestion can be added (Enter, comma, or its own option). */
  readonly allowNew = input(false);
  /** The accessible name of a chip's remove button, e.g. "Retirer l'étiquette été". */
  readonly removeLabel = input.required<(value: string) => string>();
  /** The label of the option that adds the text typed as a new value, e.g. "Ajouter « été »". */
  readonly newLabel = input<(text: string) => string>((text) => text);
  /** Turns a typed text into a value (trimmed, lower case…); an empty result adds nothing. */
  readonly normalize = input<(text: string) => string>((text) => text.trim());
  readonly hint = input<string | null>(null);
  /** The message shown under the field, already translated; null = valid. */
  readonly error = input<string | null>(null);
  /** The text typed changed (empty after a pick): the caller loads the suggestions for it. */
  readonly typed = output<string>();

  protected readonly id = `ui-chips-${++next}`;
  protected readonly idList = `${this.id}-list`;
  protected readonly idOption = `${this.id}-option-`;
  protected readonly idHint = `${this.id}-hint`;
  protected readonly idError = `${this.id}-error`;
  protected readonly text = signal('');
  protected readonly active = signal(-1);
  protected readonly focused = signal(false);
  private readonly dismissed = signal(false);

  /** The new value first (when allowed and not already offered), then the suggestions not chosen yet. */
  protected readonly options = computed<readonly Option[]>(() => {
    const chosen = new Set(this.values());
    const offered = this.suggestions().filter((s) => !chosen.has(s));
    const typedValue = this.normalize()(this.text());
    const addNew = this.allowNew() && typedValue !== '' && !chosen.has(typedValue) && !offered.includes(typedValue);
    return [
      ...(addNew ? [{ value: typedValue, label: this.newLabel()(typedValue) }] : []),
      ...offered.map((value) => ({ value, label: value })),
    ];
  });
  protected readonly open = computed(() => this.focused() && !this.dismissed() && this.options().length > 0);
  protected readonly describedBy = computed(
    () => [this.hint() ? this.idHint : null, this.error() ? this.idError : null].filter(Boolean).join(' ') || null,
  );

  private readonly control = viewChild.required<ElementRef<HTMLInputElement>>('control');

  /** Moves the keyboard focus into the field. */
  focus(): void {
    this.control().nativeElement.focus();
  }

  protected type(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    if (this.allowNew() && raw.includes(',')) {
      const parts = raw.split(',');
      const rest = parts.pop() ?? '';
      parts.forEach((part) => this.add(part));
      this.setText(rest);
      (event.target as HTMLInputElement).value = rest;
      return;
    }
    this.setText(raw);
  }

  protected key(event: KeyboardEvent): void {
    const count = this.options().length;
    switch (event.key) {
      case 'ArrowDown':
        if (count === 0) return;
        event.preventDefault();
        this.dismissed.set(false);
        this.active.set((this.active() + 1) % count);
        return;
      case 'ArrowUp':
        if (count === 0) return;
        event.preventDefault();
        this.active.set(this.active() <= 0 ? count - 1 : this.active() - 1);
        return;
      case 'Enter': {
        // Enter never submits the form around the field
        event.preventDefault();
        const option = this.open() ? this.options()[this.active()] : undefined;
        if (option) this.pick(option.value);
        else if (this.allowNew()) this.pick(this.text());
        return;
      }
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.dismissed.set(true);
        }
        return;
      case 'Backspace':
        if (this.text() === '' && this.values().length > 0) this.remove(this.values()[this.values().length - 1]);
        return;
    }
  }

  protected pick(text: string): void {
    this.add(text);
    this.setText('');
    this.focus();
  }

  protected remove(value: string): void {
    this.values.set(this.values().filter((v) => v !== value));
    this.focus();
  }

  private add(text: string): void {
    const value = this.normalize()(text);
    if (value === '' || this.values().includes(value)) return;
    this.values.set([...this.values(), value]);
  }

  private setText(text: string): void {
    this.text.set(text);
    this.active.set(-1);
    this.dismissed.set(false);
    this.typed.emit(text);
  }
}

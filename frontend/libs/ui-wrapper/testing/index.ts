// @app/ui-wrapper/testing — the wrappers' test harness. Feature specs drive wrappers through these
// functions and never query a wrapper's inner DOM, so changing the wrappers' markup (or adopting a
// component framework) touches this file only. Specs only.

// White space is squeezed as the page shows it, except the non-breaking space (U+00A0) the French
// texts put before « ? », « ! », « : » — a spec compares it with the text of fr.json as written.
const text = (e: Element | null | undefined): string => (e?.textContent ?? '').replace(/[^\S\u00a0]+/g, ' ').trim();

/** A text field (`ui-field-text`). */
export interface FieldHarness {
  readonly label: string;
  /** The native control, to compare with `document.activeElement`. */
  readonly control: HTMLInputElement | HTMLTextAreaElement;
  type(value: string): void;
  value(): string;
  /** The message under the field, or null. */
  error(): string | null;
  /** The help under the label, or null; read with the field when shown. */
  hint(): string | null;
  /** Whether the hint is tied to the control. */
  linkedHint(): boolean;
  /** The kind of the native input (`text`, `search`). */
  kind(): string | null;
  isInvalid(): boolean;
  /** Whether the error is tied to the control (`aria-describedby` points at it). */
  linkedError(): boolean;
  hasFocus(): boolean;
  inputMode(): string | null;
  isMultiline(): boolean;
  /** Presses a key in the field (keydown, then keyup). */
  key(key: string): void;
}

function fieldHarness(host: Element): FieldHarness {
  const control = host.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
  if (!control) throw new Error('ui-field-text without a control');
  const described = () =>
    (control.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map((id) => host.querySelector(`[id="${id}"]`));
  const elementError = () => described().find((e) => e?.classList.contains('error')) ?? null;
  return {
    label: text(host.querySelector('label')),
    control,
    type(value) {
      control.value = value;
      control.dispatchEvent(new Event('input', { bubbles: true }));
    },
    value: () => control.value,
    error: () => (host.querySelector('.error') ? text(host.querySelector('.error')) : null),
    hint: () => (host.querySelector('.hint') ? text(host.querySelector('.hint')) : null),
    linkedHint: () => described().some((e) => e?.classList.contains('hint')),
    kind: () => control.getAttribute('type'),
    isInvalid: () => control.getAttribute('aria-invalid') === 'true',
    linkedError: () => !!elementError() && text(elementError()) !== '',
    hasFocus: () => control.ownerDocument.activeElement === control,
    inputMode: () => control.getAttribute('inputmode'),
    isMultiline: () => control instanceof HTMLTextAreaElement,
    key(key) {
      control.dispatchEvent(new KeyboardEvent('keydown', { key: key, bubbles: true, cancelable: true }));
      control.dispatchEvent(new KeyboardEvent('keyup', { key: key, bubbles: true }));
    },
  };
}

/** Every text field under `root`, in page order; only those labelled `label` when given. */
export function fields(root: Element, label?: string): FieldHarness[] {
  return [...root.querySelectorAll('ui-field-text')]
    .map(fieldHarness)
    .filter((c) => label === undefined || c.label === label);
}

/** The text field labelled `label` (the `rank`-th one when several share the label). */
export function field(root: Element, label: string, rank = 0): FieldHarness {
  const found = fields(root, label)[rank];
  if (!found) throw new Error(`No field « ${label} » (rank ${rank})`);
  return found;
}

/** A button (`ui-button`). */
export interface ButtonHarness {
  /** Accessible name: `aria-label`, else the visible text. */
  readonly name: string;
  readonly element: HTMLButtonElement;
  press(): void;
  text(): string;
  isDisabled(): boolean;
  isBusy(): boolean;
  /** A toggle: true or false; null for a plain button. */
  isPressed(): boolean | null;
  hasFocus(): boolean;
}

function buttonHarness(host: Element): ButtonHarness {
  const element = host.querySelector('button');
  if (!element) throw new Error('ui-button without a button');
  return {
    name: element.getAttribute('aria-label') ?? text(element),
    element,
    press: () => element.click(),
    text: () => text(element),
    isDisabled: () => element.getAttribute('aria-disabled') === 'true',
    isBusy: () => element.getAttribute('aria-busy') === 'true',
    isPressed: () => (element.hasAttribute('aria-pressed') ? element.getAttribute('aria-pressed') === 'true' : null),
    hasFocus: () => element.ownerDocument.activeElement === element,
  };
}

/** Every button under `root` (dialogs included), in page order. */
export function buttons(root: Element): ButtonHarness[] {
  return [...root.querySelectorAll('ui-button')].map(buttonHarness);
}

/** The button whose accessible name is `name`, outside open or closed dialogs unless `root` is one. */
export function button(root: Element, name: string): ButtonHarness {
  const found = [...root.querySelectorAll('ui-button')]
    .filter((b) => root.tagName === 'DIALOG' || !b.closest('dialog'))
    .map(buttonHarness)
    .find((b) => b.name === name);
  if (!found) throw new Error(`No button « ${name} »`);
  return found;
}

/** Whether a button named `name` is shown (outside dialogs). */
export function aButton(root: Element, name: string): boolean {
  try {
    button(root, name);
    return true;
  } catch {
    return false;
  }
}

/** A link (`ui-link`). */
export interface LinkHarness {
  readonly name: string;
  readonly element: HTMLAnchorElement;
  href(): string | null;
  click(): void;
  hasFocus(): boolean;
  /** Whether the link is marked as the one in force (`aria-current`). */
  isCurrent(): boolean;
}

/** The link whose visible text is `name`. */
export function link(root: Element, name: string): LinkHarness {
  const element = [...root.querySelectorAll<HTMLAnchorElement>('ui-link a')].find((a) => text(a) === name);
  if (!element) throw new Error(`No link « ${name} »`);
  return {
    name,
    element,
    href: () => element.getAttribute('href'),
    click: () => element.click(),
    hasFocus: () => element.ownerDocument.activeElement === element,
    isCurrent: () => element.getAttribute('aria-current') === 'true',
  };
}

/** The visible texts of every link under `root` with this look (`chip`, `card`…), in page order. */
export function linkTexts(root: Element, variant: string): string[] {
  return [...root.querySelectorAll<HTMLAnchorElement>(`ui-link a.link--${variant}`)].map((a) => text(a));
}

/** A select field (`ui-field-select`). */
export interface SelectHarness {
  readonly label: string;
  readonly control: HTMLSelectElement;
  choose(value: string): void;
  value(): string;
  /** The labels of the choices, in order. */
  options(): string[];
  error(): string | null;
}

/** The select field labelled `label`. */
export function selectField(root: Element, label: string): SelectHarness {
  const host = [...root.querySelectorAll('ui-field-select')].find((h) => text(h.querySelector('label')) === label);
  const control = host?.querySelector('select');
  if (!host || !control) throw new Error(`No select field « ${label} »`);
  return {
    label,
    control,
    choose(value) {
      control.value = value;
      control.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value: () => control.value,
    options: () => [...control.options].map((o) => text(o)),
    error: () => (host.querySelector('.error') ? text(host.querySelector('.error')) : null),
  };
}

/** The confirmation dialog (`ui-dialog-confirmation`) under `root`. */
export interface DialogHarness {
  isOpen(): boolean;
  title(): string;
  text(): string;
  button(name: string): ButtonHarness;
  /** Presses Escape (the dialog's `cancel` event). */
  escape(): void;
}

export function dialog(root: Element, rank = 0): DialogHarness {
  const element = root.querySelectorAll('ui-dialog-confirmation dialog')[rank] as HTMLDialogElement | undefined;
  if (!element) throw new Error('No dialog');
  return {
    isOpen: () => element.hasAttribute('open'),
    title: () => text(element.querySelector('h2')),
    text: () => text(element.querySelector('p')),
    button: (name) => button(element, name),
    escape: () => element.dispatchEvent(new Event('cancel', { cancelable: true })),
  };
}

/** The open confirmation dialog, or null. */
export function dialogOpen(root: Element): DialogHarness | null {
  const all = root.querySelectorAll('ui-dialog-confirmation dialog');
  for (let i = 0; i < all.length; i++) {
    if (all[i].hasAttribute('open')) return dialog(root, i);
  }
  return null;
}

/** A feedback message (`ui-message`). */
export interface MessageHarness {
  text(): string;
  /** `alert`, `status` or null. */
  role(): string | null;
  variant(): string;
}

/** Every feedback message under `root`, in page order. */
export function messages(root: Element): MessageHarness[] {
  return [...root.querySelectorAll('ui-message')].map((host) => {
    const box = host.firstElementChild as HTMLElement;
    return {
      text: () => text(box.querySelector('.content')),
      role: () => box.getAttribute('role'),
      variant: () => (box.className.match(/message--(\w+)/)?.[1] ?? ''),
    };
  });
}

/** The texts of every feedback message under `root`. */
export function textsMessages(root: Element): string[] {
  return messages(root).map((m) => m.text());
}

/** Whether a loading indicator is visible (it shows only after its delay). */
export function loadingVisible(root: Element): boolean {
  return [...root.querySelectorAll('ui-loading')].some((c) => text(c) !== '');
}

/** A chips field with suggestions (`ui-field-chips`). */
export interface ChipsHarness {
  readonly label: string;
  readonly control: HTMLInputElement;
  type(text: string): void;
  /** Presses a key in the field (keydown only, as the field reacts to it). */
  key(key: string): void;
  value(): string;
  chips(): string[];
  /** Presses the remove button of the chip `value`, by its accessible name. */
  remove(value: string): void;
  removeLabel(value: string): string | null;
  isOpen(): boolean;
  options(): string[];
  /** Clicks the option whose text is `text`. */
  pick(text: string): void;
  /** The text of the option marked active (`aria-activedescendant`), or null. */
  activeOption(): string | null;
  hint(): string | null;
  error(): string | null;
  hasFocus(): boolean;
}

/** The chips field labelled `label`. */
export function chipsField(root: Element, label: string): ChipsHarness {
  const host = [...root.querySelectorAll('ui-field-chips')].find((h) => text(h.querySelector('label')) === label);
  const control = host?.querySelector<HTMLInputElement>('input[role="combobox"]');
  if (!host || !control) throw new Error(`No chips field « ${label} »`);
  const chipOf = (value: string) => [...host.querySelectorAll('.chip')].find((c) => text(c.querySelector('span')) === value);
  return {
    label,
    control,
    type(value) {
      control.value = value;
      control.dispatchEvent(new Event('input', { bubbles: true }));
    },
    key(key) {
      control.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    },
    value: () => control.value,
    chips: () => [...host.querySelectorAll('.chip > span')].map((s) => text(s)),
    remove(value) {
      const button = chipOf(value)?.querySelector('button');
      if (!button) throw new Error(`No chip « ${value} »`);
      button.click();
    },
    removeLabel: (value) => chipOf(value)?.querySelector('button')?.getAttribute('aria-label') ?? null,
    isOpen: () => control.getAttribute('aria-expanded') === 'true',
    options: () => [...host.querySelectorAll('[role="option"]')].map((o) => text(o)),
    pick(optionText) {
      const option = [...host.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => text(o) === optionText);
      if (!option) throw new Error(`No option « ${optionText} »`);
      option.click();
    },
    activeOption() {
      const id = control.getAttribute('aria-activedescendant');
      return id ? text(host.querySelector(`[id="${id}"]`)) : null;
    },
    hint: () => (host.querySelector('.hint') ? text(host.querySelector('.hint')) : null),
    error: () => (host.querySelector('.error') ? text(host.querySelector('.error')) : null),
    hasFocus: () => control.ownerDocument.activeElement === control,
  };
}

/** A modal panel (`ui-dialog`). */
export interface PanelHarness {
  readonly element: HTMLDialogElement;
  isOpen(): boolean;
  title(): string;
  /** The text of the projected content. */
  text(): string;
  /** The close button. */
  close(): ButtonHarness;
  /** Presses Escape (the dialog's `cancel` event). */
  escape(): void;
}

/** The modal panel under `root` (the `rank`-th one). */
export function panel(root: Element, rank = 0): PanelHarness {
  const element = root.querySelectorAll('ui-dialog dialog')[rank] as HTMLDialogElement | undefined;
  if (!element) throw new Error('No panel');
  const closing = element.querySelector(':scope > .actions ui-button');
  if (!closing) throw new Error('Panel without a close button');
  return {
    element,
    isOpen: () => element.hasAttribute('open'),
    title: () => text(element.querySelector('h2')),
    text: () => text(element.querySelector('.body')),
    close: () => buttonHarness(closing),
    escape: () => element.dispatchEvent(new Event('cancel', { cancelable: true })),
  };
}

/** A − / + number chooser (`ui-stepper`). */
export interface StepperHarness {
  /** The value as shown ("6 portions"). */
  value(): string;
  /** Whether the value is announced when it changes. */
  isAnnounced(): boolean;
  decrease(): ButtonHarness;
  increase(): ButtonHarness;
}

/** The stepper named `label` (its group name) under `root`, dialogs included. */
export function stepper(root: Element, label: string): StepperHarness {
  const group = [...root.querySelectorAll('ui-stepper [role="group"]')].find(
    (g) => g.getAttribute('aria-label') === label,
  );
  if (!group) throw new Error(`No stepper « ${label} »`);
  const [less, more] = [...group.querySelectorAll('ui-button')];
  const output = group.querySelector('output');
  return {
    value: () => text(output),
    isAnnounced: () => output?.getAttribute('aria-live') === 'polite',
    decrease: () => buttonHarness(less),
    increase: () => buttonHarness(more),
  };
}

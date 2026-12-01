// @app/ui-wrapper/testing — the wrappers' test harness. Feature specs drive wrappers through these
// functions and never query a wrapper's inner DOM, so changing the wrappers' markup (or adopting a
// component framework) touches this file only. Specs only.

const text = (e: Element | null | undefined): string => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** A text field (`ui-field-text`). */
export interface FieldHarness {
  readonly label: string;
  /** The native control, to compare with `document.activeElement`. */
  readonly control: HTMLInputElement | HTMLTextAreaElement;
  type(value: string): void;
  value(): string;
  /** The message under the field, or null. */
  error(): string | null;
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
  const elementError = () => {
    const id = control.getAttribute('aria-describedby');
    return id ? host.querySelector(`[id="${id}"]`) : null;
  };
  return {
    label: text(host.querySelector('label')),
    control,
    type(value) {
      control.value = value;
      control.dispatchEvent(new Event('input', { bubbles: true }));
    },
    value: () => control.value,
    error: () => (host.querySelector('.error') ? text(host.querySelector('.error')) : null),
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
  estDisabled(): boolean;
  isBusy(): boolean;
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
    estDisabled: () => element.getAttribute('aria-disabled') === 'true',
    isBusy: () => element.getAttribute('aria-busy') === 'true',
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
export interface HarnaisLink {
  readonly name: string;
  readonly element: HTMLAnchorElement;
  href(): string | null;
  cliquer(): void;
  hasFocus(): boolean;
}

/** The link whose visible text is `name`. */
export function link(root: Element, name: string): HarnaisLink {
  const element = [...root.querySelectorAll<HTMLAnchorElement>('ui-link a')].find((a) => text(a) === name);
  if (!element) throw new Error(`No link « ${name} »`);
  return {
    name,
    element,
    href: () => element.getAttribute('href'),
    cliquer: () => element.click(),
    hasFocus: () => element.ownerDocument.activeElement === element,
  };
}

/** The confirmation dialog (`ui-dialog-confirmation`) under `root`. */
export interface DialogHarness {
  isOpen(): boolean;
  title(): string;
  text(): string;
  button(name: string): ButtonHarness;
  /** Presses Escape (the dialog's `cancel` event). */
  echap(): void;
}

export function dialog(root: Element, rank = 0): DialogHarness {
  const element = root.querySelectorAll('ui-dialog-confirmation dialog')[rank] as HTMLDialogElement | undefined;
  if (!element) throw new Error('No dialog');
  return {
    isOpen: () => element.hasAttribute('open'),
    title: () => text(element.querySelector('h2')),
    text: () => text(element.querySelector('p')),
    button: (name) => button(element, name),
    echap: () => element.dispatchEvent(new Event('cancel', { cancelable: true })),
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
export interface HarnaisMessage {
  text(): string;
  /** `alert`, `status` or null. */
  role(): string | null;
  variant(): string;
}

/** Every feedback message under `root`, in page order. */
export function messages(root: Element): HarnaisMessage[] {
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

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { button, field, loadingVisible, dialog, link, messages, selectField } from './testing';
import { UiButton } from './button';
import { UiFieldText } from './text-field';
import { UiFieldSelect } from './select-field';
import { UiLoading } from './loading';
import { UiDialogConfirmation } from './confirm-dialog';
import { UiLink } from './link';
import { UiMessage } from './message';

@Component({
  imports: [UiButton, UiFieldText, UiFieldSelect, UiLoading, UiDialogConfirmation, UiLink, UiMessage],
  template: `
    <ui-field-text label="Title" [(value)]="title" [error]="error()" />
    <ui-field-text label="Quantity" inputMode="decimal" />
    <ui-field-text label="Step" [multiline]="true" />
    <ui-field-text label="Tags" hint="Separated by commas" [error]="error()" />
    <ui-field-text label="Search" [search]="true" />
    <ui-field-select label="Category" [options]="options" [(value)]="category" />
    <ui-link to="/recipes" [query]="{ tag: 'quick' }" variant="chip" [current]="true">quick</ui-link>
    <ui-button variant="main" [busy]="busy()" (press)="presses = presses + 1">Save</ui-button>
    <ui-button accessibleName="Remove l'ingredient 3" (press)="open.set(true)">Remove</ui-button>
    <ui-link to="/recipes" variant="back">My recipes</ui-link>
    <ui-message variant="error" announcement="alert">Failure</ui-message>
    @if (load()) {
      <ui-loading label="Loading" />
    }
    <ui-dialog-confirmation
      [open]="open()"
      title="Delete ?"
      text="Permanently."
      labelCancel="Cancel"
      labelConfirm="Delete"
      (dismiss)="cancellations = cancellations + 1; open.set(false)"
    />
  `,
})
class Host {
  readonly title = signal('');
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  readonly open = signal(false);
  readonly load = signal(false);
  readonly category = signal('main');
  readonly options = [
    { value: 'starter', label: 'Starter' },
    { value: 'main', label: 'Main' },
  ];
  presses = 0;
  cancellations = 0;
}

describe('ui-wrapper', () => {
  async function raise() {
    TestBed.configureTestingModule({ imports: [Host], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
    return { fixture, host: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }

  afterEach(() => vi.useRealTimers());

  it('field: two-way value, error tied to the control, keyboards', async () => {
    const { fixture, host, root } = await raise();
    field(root, 'Title').type('Tarte');
    expect(host.title()).toBe('Tarte');
    expect(field(root, 'Title').isInvalid()).toBe(false);
    host.error.set('Le titre est obligatoire.');
    await fixture.whenStable();
    const title = field(root, 'Title');
    expect(title.error()).toContain('Le titre est obligatoire.');
    expect(title.isInvalid()).toBe(true);
    expect(title.linkedError()).toBe(true);
    expect(field(root, 'Quantity').inputMode()).toBe('decimal');
    expect(field(root, 'Step').isMultiline()).toBe(true);
  });

  it('field: hint and error both read with the control; search keyboard', async () => {
    const { fixture, host, root } = await raise();
    expect(field(root, 'Tags').hint()).toBe('Separated by commas');
    expect(field(root, 'Tags').linkedHint()).toBe(true);
    host.error.set('Too long');
    await fixture.whenStable();
    expect(field(root, 'Tags').linkedHint()).toBe(true);
    expect(field(root, 'Tags').linkedError()).toBe(true);
    expect(field(root, 'Search').kind()).toBe('search');
    expect(field(root, 'Title').kind()).toBe('text');
  });

  it('select: shows the value, two-way choice', async () => {
    const { host, root } = await raise();
    const category = selectField(root, 'Category');
    expect(category.options()).toEqual(['Starter', 'Main']);
    expect(category.value()).toBe('main');
    category.choose('starter');
    expect(host.category()).toBe('starter');
  });

  it('button: ignores presses while busy, keeps its accessible name', async () => {
    const { fixture, host, root } = await raise();
    button(root, 'Save').press();
    expect(host.presses).toBe(1);
    host.busy.set(true);
    await fixture.whenStable();
    expect(button(root, 'Save').isBusy()).toBe(true);
    button(root, 'Save').press();
    expect(host.presses).toBe(1);
    expect(button(root, "Remove l'ingredient 3").text()).toBe('Remove');
  });

  it('dialog: opens with focus on cancel, Escape cancels, focus returns to the opener', async () => {
    const { fixture, host, root } = await raise();
    const opener = button(root, "Remove l'ingredient 3");
    opener.element.focus();
    opener.press();
    await fixture.whenStable();
    const d = dialog(root);
    expect(d.isOpen()).toBe(true);
    expect(d.title()).toBe('Delete ?');
    expect(d.button('Cancel').hasFocus()).toBe(true);
    d.escape();
    await fixture.whenStable();
    expect(host.cancellations).toBe(1);
    expect(d.isOpen()).toBe(false);
    expect(opener.hasFocus()).toBe(true);
  });

  it('link and message', async () => {
    const { root } = await raise();
    expect(link(root, 'My recipes').href()).toBe('/recipes');
    expect(link(root, 'My recipes').isCurrent()).toBe(false);
    expect(link(root, 'quick').href()).toBe('/recipes?tag=quick');
    expect(link(root, 'quick').isCurrent()).toBe(true);
    expect(messages(root)[0].role()).toBe('alert');
    expect(messages(root)[0].text()).toBe('Failure');
  });

  it('loading: shown only after 300 ms', async () => {
    const { fixture, host, root } = await raise();
    vi.useFakeTimers();
    host.load.set(true);
    fixture.detectChanges();
    vi.advanceTimersByTime(299);
    fixture.detectChanges();
    expect(loadingVisible(root)).toBe(false);
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(loadingVisible(root)).toBe(true);
  });
});

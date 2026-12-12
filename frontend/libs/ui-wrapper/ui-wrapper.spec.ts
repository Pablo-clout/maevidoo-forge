import { Location } from '@angular/common';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { button, chipsField, field, loadingVisible, dialog, link, messages, panel, selectField, stepper } from './testing';
import { UiBarActions } from './action-bar';
import { UiButton } from './button';
import { UiFieldText } from './text-field';
import { UiFieldSelect } from './select-field';
import { UiFieldChips } from './chips-field';
import { UiLoading } from './loading';
import { UiDialogConfirmation } from './confirm-dialog';
import { UiDialog } from './dialog';
import { UiStepper } from './stepper';
import { UiLink } from './link';
import { UiMessage } from './message';

@Component({
  imports: [UiButton, UiFieldText, UiFieldSelect, UiFieldChips, UiLoading, UiDialogConfirmation, UiDialog, UiStepper, UiLink, UiMessage],
  template: `
    <ui-field-text label="Title" [(value)]="title" [error]="error()" />
    <ui-field-text label="Quantity" inputMode="decimal" />
    <ui-field-text label="Step" [multiline]="true" />
    <ui-field-text label="Tags" hint="Separated by commas" [error]="error()" />
    <ui-field-text label="Search" [search]="true" />
    <ui-field-chips
      label="Tags"
      [(values)]="tags"
      [suggestions]="suggestions()"
      [allowNew]="true"
      [removeLabel]="removeLabel"
      [newLabel]="newLabel"
      [normalize]="normalize"
      (typed)="typed.push($event)"
    />
    <ui-field-chips label="Filter" [(values)]="filter" [suggestions]="suggestions()" [removeLabel]="removeLabel" />
    <ui-field-select label="Category" [options]="options" [(value)]="category" />
    <ui-link to="/recipes" [query]="{ tag: 'quick' }" variant="chip" [current]="true">quick</ui-link>
    <ui-button variant="main" [busy]="busy()" (press)="presses = presses + 1">Save</ui-button>
    <ui-button size="large" (press)="panelOpen.set(true)">Ingredients</ui-button>
    <ui-button size="compact" [pressed]="perServing()" (press)="perServing.set(true)">Per serving</ui-button>
    <ui-button variant="card" [pressed]="!perServing()" (press)="perServing.set(false)">Whole recipe</ui-button>
    <ui-dialog [open]="panelOpen()" title="Ingredients" labelClose="Close" (dismiss)="closings = closings + 1; panelOpen.set(false)">
      <p>200 g flour</p>
      <ui-stepper label="Servings" [(value)]="servings" [valueText]="servings() + ' servings'" decreaseLabel="One less" increaseLabel="One more" [max]="5" />
    </ui-dialog>
    <ui-button accessibleName="Remove l'ingredient 3" (press)="open.set(true)">Remove</ui-button>
    <ui-button variant="picture" accessibleName="Photo 1 of 2" (press)="presses = presses + 1"><img src="data:," alt="" /></ui-button>
    <ui-link to="/recipes" variant="back">My recipes</ui-link>
    <ui-message variant="error" announcement="alert">Failure</ui-message>
    <ui-message variant="warning">Not done</ui-message>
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
  readonly tags = signal<readonly string[]>(['summer']);
  readonly filter = signal<readonly string[]>([]);
  readonly suggestions = signal<readonly string[]>([]);
  readonly typed: string[] = [];
  readonly removeLabel = (value: string) => `Remove ${value}`;
  readonly newLabel = (text: string) => `Add "${text}"`;
  readonly normalize = (text: string) => text.trim().toLowerCase();
  readonly options = [
    { value: 'starter', label: 'Starter' },
    { value: 'main', label: 'Main' },
  ];
  readonly panelOpen = signal(false);
  readonly servings = signal(4);
  readonly perServing = signal(true);
  presses = 0;
  cancellations = 0;
  closings = 0;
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

  it('chips: suggestions as a listbox, keyboard picks, new values, remove', async () => {
    const { fixture, host, root } = await raise();
    let tags = chipsField(root, 'Tags');
    expect(tags.chips()).toEqual(['summer']);
    expect(tags.removeLabel('summer')).toBe('Remove summer');
    tags.control.focus();
    tags.type('Qu');
    host.suggestions.set(['quick', 'quiche', 'summer']);
    await fixture.whenStable();
    tags = chipsField(root, 'Tags');
    expect(host.typed).toEqual(['Qu']);
    expect(tags.isOpen()).toBe(true);
    expect(tags.options()).toEqual(['Add "qu"', 'quick', 'quiche']); // a chosen value is not offered again
    tags.key('ArrowDown');
    tags.key('ArrowDown');
    await fixture.whenStable();
    expect(tags.activeOption()).toBe('quick');
    tags.key('Enter');
    await fixture.whenStable();
    expect(host.tags()).toEqual(['summer', 'quick']);
    expect(tags.value()).toBe('');
    expect(host.typed.at(-1)).toBe('');

    tags.type('Fait maison, Été,');
    await fixture.whenStable();
    expect(host.tags()).toEqual(['summer', 'quick', 'fait maison', 'été']);
    tags.type('dessert');
    tags.key('Enter');
    await fixture.whenStable();
    expect(host.tags()).toContain('dessert');

    tags.key('Backspace');
    await fixture.whenStable();
    expect(host.tags()).not.toContain('dessert');
    tags.remove('summer');
    await fixture.whenStable();
    expect(host.tags()).toEqual(['quick', 'fait maison', 'été']);
    expect(tags.hasFocus()).toBe(true);
    tags.key('Escape');
    await fixture.whenStable();
    expect(tags.isOpen()).toBe(false);
  });

  it('chips without new values: only suggestions are picked, Enter adds nothing else', async () => {
    const { fixture, host, root } = await raise();
    const filter = chipsField(root, 'Filter');
    filter.control.focus();
    filter.type('xyz');
    filter.key('Enter');
    await fixture.whenStable();
    expect(host.filter()).toEqual([]);
    host.suggestions.set(['quick']);
    await fixture.whenStable();
    chipsField(root, 'Filter').pick('quick');
    await fixture.whenStable();
    expect(host.filter()).toEqual(['quick']);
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
    expect(messages(root)[1].variant()).toBe('warning');
    expect(messages(root)[1].role()).toBe('status');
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
  it('button: a large size for the buttons pressed often', async () => {
    const { root } = await raise();
    expect(button(root, 'Ingredients').element.classList).toContain('button--large');
    expect(button(root, 'Save').element.classList).toContain('button--regular');
  });

  it('button: a toggle says whether it is in force; a plain button says nothing; a card variant', async () => {
    const { fixture, root } = await raise();
    expect(button(root, 'Save').isPressed()).toBeNull();
    expect(button(root, 'Save').element.hasAttribute('aria-pressed')).toBe(false);
    expect(button(root, 'Per serving').isPressed()).toBe(true);
    expect(button(root, 'Whole recipe').isPressed()).toBe(false);
    expect(button(root, 'Whole recipe').element.classList).toContain('button--card');
    expect(button(root, 'Per serving').element.classList).toContain('button--compact');
    button(root, 'Whole recipe').press();
    await fixture.whenStable();
    expect(button(root, 'Per serving').isPressed()).toBe(false);
    expect(button(root, 'Whole recipe').isPressed()).toBe(true);
  });

  it('button: a picture variant is named by its accessible name, its image silent', async () => {
    const { root } = await raise();
    const picture = button(root, 'Photo 1 of 2');
    expect(picture.element.classList).toContain('button--picture');
    expect(picture.element.querySelector('img')?.getAttribute('alt')).toBe('');
  });

  it('panel: opens with focus on close, Escape or close dismiss, focus returns to the opener', async () => {
    const { fixture, host, root } = await raise();
    const p = panel(root);
    expect(p.isOpen()).toBe(false);
    const opener = button(root, 'Ingredients');
    opener.element.focus();
    opener.press();
    await fixture.whenStable();
    expect(p.isOpen()).toBe(true);
    expect(p.title()).toBe('Ingredients');
    expect(p.text()).toContain('200 g flour');
    expect(p.element.getAttribute('aria-labelledby')).toBe(p.element.querySelector('h2')?.id);
    expect(p.close().hasFocus()).toBe(true);
    p.escape();
    await fixture.whenStable();
    expect(host.closings).toBe(1);
    expect(p.isOpen()).toBe(false);
    expect(opener.hasFocus()).toBe(true);
    opener.press();
    await fixture.whenStable();
    p.close().press();
    await fixture.whenStable();
    expect(host.closings).toBe(2);
    expect(p.isOpen()).toBe(false);
    expect(opener.hasFocus()).toBe(true);
  });

  it('stepper: − and + change the value within its bounds, announced politely', async () => {
    const { fixture, host, root } = await raise();
    const s = stepper(root, 'Servings');
    expect(s.value()).toBe('4 servings');
    expect(s.isAnnounced()).toBe(true);
    expect(s.decrease().name).toBe('One less');
    s.increase().press();
    await fixture.whenStable();
    expect(host.servings()).toBe(5);
    expect(s.value()).toBe('5 servings');
    expect(s.increase().isDisabled()).toBe(true);
    s.increase().press();
    expect(host.servings()).toBe(5);
    host.servings.set(1);
    await fixture.whenStable();
    expect(s.decrease().isDisabled()).toBe(true);
    s.decrease().press();
    expect(host.servings()).toBe(1);
  });

  it('action bar: one row on request', async () => {
    TestBed.configureTestingModule({ imports: [OneRowHost] });
    const fixture = TestBed.createComponent(OneRowHost);
    await fixture.whenStable();
    const bars = (fixture.nativeElement as HTMLElement).querySelectorAll('ui-bar-actions');
    expect(bars[0].classList).toContain('one-row');
    expect(bars[1].classList).not.toContain('one-row');
  });
});

@Component({
  imports: [UiBarActions, UiButton],
  template: `<ui-bar-actions [oneRow]="true"><ui-button>A</ui-button></ui-bar-actions><ui-bar-actions><ui-button>B</ui-button></ui-bar-actions>`,
})
class OneRowHost {}

/** Three pages and links between them: one adds an entry to the history, one replaces it, one goes back. */
@Component({
  imports: [UiLink],
  template: `
    <ui-link to="/list">Push</ui-link>
    <ui-link to="/card" [replaceUrl]="true">Replace</ui-link>
    <ui-link to="/card" [query]="{ tab: 'steps' }" variant="back" [historyBack]="true">Back</ui-link>
  `,
})
class HistoryHost {}

@Component({ template: '' })
class Page {}

describe('ui-link and the history', () => {
  async function raise() {
    TestBed.configureTestingModule({
      imports: [HistoryHost],
      providers: [
        provideRouter([
          { path: 'list', component: Page },
          { path: 'card', component: Page },
          { path: 'cook', component: Page },
        ]),
      ],
    });
    const fixture = TestBed.createComponent(HistoryHost);
    await fixture.whenStable();
    const router = TestBed.inject(Router);
    const location = TestBed.inject(Location);
    await router.navigateByUrl('/list');
    await router.navigateByUrl('/card');
    await router.navigateByUrl('/cook');
    /** Goes back once in the history and waits for the router. */
    const back = async () => {
      location.back();
      await vi.waitFor(() => expect(router.navigated && !router.currentNavigation()).toBe(true));
      await fixture.whenStable();
    };
    return { fixture, router, location, back, root: fixture.nativeElement as HTMLElement };
  }

  it('by default a link adds an entry: Back comes back to the page it left', async () => {
    const { router, location, back, root } = await raise();
    link(root, 'Push').click();
    await vi.waitFor(() => expect(router.url).toBe('/list'));
    await back();
    expect(location.path()).toBe('/cook');
  });

  it('replaceUrl: the target takes the place of the page in the history', async () => {
    const { router, location, back, root } = await raise();
    expect(link(root, 'Replace').href()).toBe('/card');
    link(root, 'Replace').click();
    await vi.waitFor(() => expect(router.url).toBe('/card'));
    await back();
    expect(location.path()).toBe('/card'); // the card before "cook", which is gone
    await back();
    expect(location.path()).toBe('/list');
  });

  it('historyBack: a click goes back one entry and keeps the address; a click for a new tab does not', async () => {
    const { location, back, root } = await raise();
    const backLink = link(root, 'Back');
    expect(backLink.href()).toBe('/card?tab=steps');
    expect(backLink.element.classList).toContain('link--back');
    const newTab = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
    backLink.element.addEventListener('click', (event) => event.preventDefault(), { once: true }); // jsdom would follow it
    backLink.element.dispatchEvent(newTab);
    expect(location.path()).toBe('/cook');
    const plain = new MouseEvent('click', { bubbles: true, cancelable: true });
    backLink.element.dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(location.path()).toBe('/card'));
    await back();
    expect(location.path()).toBe('/list'); // one Back from the card: the card is not there twice
  });
});

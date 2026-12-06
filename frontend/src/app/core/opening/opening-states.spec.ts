import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { aButton, button, link } from '@app/ui-wrapper/testing';
import { testTranslations, text } from '../i18n/transloco-test';
import { ArrivalFocus, Opening, focusOnArrival } from './opening';
import { OpeningStates, OpeningTexts } from './opening-states';

const TEXTS: OpeningTexts = {
  back: 'cook.quit',
  loading: 'cook.loading',
  missing: 'cook.missing',
  error: 'cook.error',
  backToList: 'cook.backToList',
};

/** A screen as the kitchen mode and nutrition use it: the states while opening, else a field. */
@Component({
  imports: [OpeningStates],
  template: `
    @if (opening(); as state) {
      <app-opening-states [state]="state" recipeId="7" [texts]="texts" (retry)="retried = retried + 1" />
    } @else {
      <h1>Crêpes</h1>
      <input aria-label="field" />
    }
  `,
})
class Screen {
  readonly opening = signal<Opening | null>(Opening.Loading);
  readonly texts = TEXTS;
  retried = 0;
  readonly arrival: ArrivalFocus = focusOnArrival(this.opening);
}

async function open() {
  TestBed.configureTestingModule({ imports: [testTranslations()], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Screen);
  const root = fixture.nativeElement as HTMLElement;
  document.body.appendChild(root);
  await fixture.whenStable();
  const set = async (state: Opening | null) => {
    fixture.componentInstance.opening.set(state);
    await fixture.whenStable();
  };
  return { root, screen: fixture.componentInstance, set };
}

const h1 = (root: HTMLElement) => root.querySelector('h1');

describe('OpeningStates and focusOnArrival', () => {
  afterEach(() => document.body.replaceChildren());

  it('loading: the link back to the card, no heading to focus yet', async () => {
    const { root } = await open();
    expect(link(root, text('cook.quit')).href()).toBe('/recipes/7');
    expect(h1(root)).toBeNull();
  });

  it('missing: its heading gets the focus on arrival, back to my recipes, no link back to the card', async () => {
    const { root, set } = await open();
    await set(Opening.Missing);
    expect(h1(root)?.textContent?.trim()).toBe(text('cook.missing'));
    await vi.waitFor(() => expect(document.activeElement).toBe(h1(root)));
    expect(link(root, text('cook.backToList')).href()).toBe('/recipes');
    expect(root.querySelector('header')?.textContent?.trim()).toBe('');
  });

  it('error: "Retry" asks again; after again(), the next arrival focuses the heading again', async () => {
    const { root, screen, set } = await open();
    await set(Opening.Error);
    await vi.waitFor(() => expect(document.activeElement).toBe(h1(root)));
    expect(link(root, text('cook.quit')).href()).toBe('/recipes/7');
    expect(link(root, text('cook.backToList')).href()).toBe('/recipes');
    button(root, text('common.retry')).press();
    expect(screen.retried).toBe(1);
    screen.arrival.again();
    await set(Opening.Loading);
    expect(aButton(root, text('common.retry'))).toBe(false);
    await set(Opening.Error);
    await vi.waitFor(() => expect(document.activeElement).toBe(h1(root)));
  });

  it('once per opening: without again(), a later state leaves the focus alone', async () => {
    const { root, set } = await open();
    await set(null);
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe('Crêpes'));
    (root.querySelector('input') as HTMLInputElement).focus();
    await set(Opening.Error);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(h1(root)?.textContent?.trim()).toBe(text('cook.error'));
    expect(document.activeElement).not.toBe(h1(root));
  });
});

import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { appError } from '@app/shared-state/core';
import { aButton, button, link, loadingVisible, panel, stepper, textsMessages } from '@app/ui-wrapper/testing';
import { text } from '../../core/i18n/transloco-test';
import { open, recipe } from '../screens.testing';
import { CookContainer } from './cook-container';
import { SCREEN_CHANGE_GAP_MS } from './cook-view';

const loaded = { statusRecipe: 'success' as const, recipe: recipe() };
const h1 = (root: HTMLElement) => root.querySelector('h1')?.textContent?.trim();
const h2 = (root: HTMLElement) => root.querySelector('section h2')?.textContent?.trim();
const stepText = (root: HTMLElement) => root.querySelector('.step-text')?.textContent;
const lines = (root: Element) => [...root.querySelectorAll('ul.ingredients li')].map((li) => li.textContent?.trim());
const sleepNote = (root: HTMLElement) => root.querySelector('.sleep-note')?.textContent?.trim();
const live = (root: HTMLElement) => root.querySelector('p[role="status"]')?.textContent?.trim();

/** Presses a key on the page, as a keyboard would. */
function key(name: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  return event;
}

/** A pointer event on the screen's content (jsdom has no PointerEvent: a MouseEvent carrying its fields). */
function pointer(root: HTMLElement, type: string, x: number, y: number, fields: Partial<PointerEventInit> = {}): void {
  const area = root.querySelector('.swipe') as HTMLElement;
  const init = { pointerId: 1, isPrimary: true, pointerType: 'touch', ...fields };
  area.dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }), init));
}

/** A move on the screen's content, from (200, 300) by (dx, dy): a finger unless `pointerType` says otherwise. */
function swipe(root: HTMLElement, dx: number, dy = 0, pointerType = 'touch'): void {
  pointer(root, 'pointerdown', 200, 300, { pointerType });
  pointer(root, 'pointerup', 200 + dx, 300 + dy, { pointerType });
}

/**
 * Lets `SCREEN_CHANGE_GAP_MS` pass (the clock is faked: Date only, the router's timers run). No
 * `vi.waitFor` between: with fake timers it moves the clock on each of its tries.
 */
function later(ms = SCREEN_CHANGE_GAP_MS): void {
  vi.setSystemTime(Date.now() + ms);
}

describe('Kitchen mode', () => {
  // the clock of the 400 ms between two changes of screen (kitchen/T02 AC-1): `later()` moves it
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  // AC-1, AC-2, AC-9
  it('opens the recipe of the address on its ingredients screen; the document title is the recipe', async () => {
    const { facade, root } = await open('/cook/7', CookContainer, loaded);
    expect(facade.callsOf('select')).toEqual([[7]]);
    expect(h1(root)).toBe('Crêpes');
    expect(h2(root)).toBe(text('cook.ingredients'));
    expect(stepper(root, text('cook.servings.label')).value()).toBe(text('common.servings.other', { number: 4 }));
    expect(lines(root)).toEqual(['200 g farine', '0,5 citron', 'sel']);
    expect(TestBed.inject(Title).getTitle()).toBe('Crêpes');
    expect(aButton(root, text('cook.previous'))).toBe(false);
    expect(aButton(root, text('cook.ingredients'))).toBe(false);
    expect(button(root, text('cook.next'))).toBeTruthy();
  });

  // AC-2, AC-3
  it('one step per screen: "Step n of N", its text; Next and Previous move through the address', async () => {
    const { root, router, stable } = await open('/cook/7?step=1', CookContainer, loaded);
    expect(h2(root)).toBe(text('cook.step', { number: 1, total: 3 }));
    expect(stepText(root)).toBe('Mélanger.\nLaisser reposer.');
    button(root, text('cook.next')).press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=2'));
    await stable();
    expect(stepText(root)).toBe('Cuire.');
    expect(live(root)).toBe(text('cook.step', { number: 2, total: 3 }));
    later();
    button(root, text('cook.previous')).press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=1'));
    later();
    button(root, text('cook.previous')).press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=0'));
    await stable();
    expect(h2(root)).toBe(text('cook.ingredients'));
    expect(aButton(root, text('cook.previous'))).toBe(false);
  });

  // AC-3
  it('the last step: the next button reads "Finish" and goes back to the recipe card', async () => {
    const { root, router } = await open('/cook/7?step=3', CookContainer, loaded);
    expect(stepText(root)).toBe('Servir chaud.');
    expect(aButton(root, text('cook.next'))).toBe(false);
    button(root, text('cook.finish')).press();
    await vi.waitFor(() => expect(router.url).toBe('/recipes/7'));
  });

  // AC-3
  it('the ← / → keys move between screens, within the bounds', async () => {
    const { root, router, stable } = await open('/cook/7?step=0', CookContainer, loaded);
    expect(key('ArrowLeft').defaultPrevented).toBe(false); // no screen before the ingredients
    expect(key('ArrowRight').defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=1'));
    key('ArrowLeft');
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=0'));
    await router.navigateByUrl('/cook/7?step=3');
    await stable();
    expect(key('ArrowRight').defaultPrevented).toBe(false); // the last step: only "Finish" leaves
    expect(router.url).toBe('/cook/7?step=3');
    expect(stepText(root)).toBe('Servir chaud.');
  });

  // AC-3
  it('a sideways swipe moves between screens; a short or mostly vertical move does not', async () => {
    const { root, router, stable } = await open('/cook/7?step=1', CookContainer, loaded);
    swipe(root, -30);
    swipe(root, -80, 120);
    await stable();
    expect(router.url).toBe('/cook/7?step=1');
    swipe(root, -120);
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=2'));
    await stable();
    later();
    swipe(root, 120);
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=1'));
  });

  describe('kitchen/T02', () => {
    // kitchen/T02 AC-1
    it('a double tap on Next moves one screen (and never finishes); two taps 400 ms apart move two', async () => {
      const { root, router, stable } = await open('/cook/7?step=1', CookContainer, loaded);
      button(root, text('cook.next')).press();
      await stable();
      expect(router.url).toBe('/cook/7?step=2');
      later(SCREEN_CHANGE_GAP_MS - 1);
      button(root, text('cook.next')).press(); // the same tap, made twice
      await stable();
      expect(router.url).toBe('/cook/7?step=2');
      later(1);
      button(root, text('cook.next')).press();
      await stable();
      expect(router.url).toBe('/cook/7?step=3');
      button(root, text('cook.finish')).press(); // a double tap that reached the last step does not finish
      await stable();
      expect(router.url).toBe('/cook/7?step=3');
      later();
      button(root, text('cook.finish')).press();
      await stable();
      expect(router.url).toBe('/recipes/7');
    });

    // kitchen/T02 AC-1
    it('a double tap on Previous, or a swipe right after a tap, moves one screen', async () => {
      const { root, router, stable } = await open('/cook/7?step=3', CookContainer, loaded);
      button(root, text('cook.previous')).press();
      await stable();
      expect(router.url).toBe('/cook/7?step=2');
      button(root, text('cook.previous')).press();
      swipe(root, 120);
      await stable();
      expect(router.url).toBe('/cook/7?step=2');
      later();
      swipe(root, 120);
      await stable();
      expect(router.url).toBe('/cook/7?step=1');
      swipe(root, -120);
      await stable();
      expect(router.url).toBe('/cook/7?step=1');
      later();
      swipe(root, -120);
      await stable();
      expect(router.url).toBe('/cook/7?step=2');
    });

    // kitchen/T02 AC-4, AC-3
    it('a mouse drag selects text and never swipes; a finger and a pen do; a second finger (pinch) cancels it', async () => {
      const { root, router, stable } = await open('/cook/7?step=1', CookContainer, loaded);
      swipe(root, -120, 0, 'mouse');
      await stable();
      expect(router.url).toBe('/cook/7?step=1');
      swipe(root, -120, 0, 'pen');
      await stable();
      expect(router.url).toBe('/cook/7?step=2');
      later();
      pointer(root, 'pointerdown', 200, 300);
      pointer(root, 'pointerdown', 260, 320, { pointerId: 2, isPrimary: false }); // the second finger of a pinch
      pointer(root, 'pointerup', 60, 300);
      await stable();
      expect(router.url).toBe('/cook/7?step=2');
      swipe(root, 120, 0, 'touch');
      await stable();
      expect(router.url).toBe('/cook/7?step=1');
    });

    /**
     * The list, then the card, then the kitchen mode opened from it — as a person goes (the screen
     * first opened by `open` is left behind in the history).
     */
    async function fromTheCard(state: Parameters<typeof open>[2], step = '') {
      const opened = await open('/cook/7', CookContainer, state);
      await opened.router.navigateByUrl('/recipes');
      await opened.router.navigateByUrl('/recipes/7');
      await opened.router.navigateByUrl(`/cook/7${step}`);
      await opened.stable();
      return opened;
    }

    /** Goes back once, as the phone's Back does, and lets the router follow. */
    async function back(stable: () => Promise<void>): Promise<void> {
      const location = TestBed.inject(Location);
      const router = TestBed.inject(Router);
      const before = location.path();
      location.back();
      await vi.waitFor(() => {
        expect(location.path()).not.toBe(before);
        expect(router.url).toBe(location.path());
      });
      await stable();
    }

    // kitchen/T02 AC-2, end review K1
    it('"Finish", opened from the card: back in the history to it, and one Back then leaves the card', async () => {
      const { root, router, stable } = await fromTheCard(loaded, '?step=3');
      button(root, text('cook.finish')).press();
      await vi.waitFor(() => expect(router.url).toBe('/recipes/7'));
      await back(stable);
      expect(router.url).toBe('/recipes');
    });

    // kitchen/T02 AC-2, end review K1
    it('"Quit" too, after moves inside the kitchen mode; the address of the link stays the card', async () => {
      const { root, router, stable } = await fromTheCard(loaded);
      await router.navigateByUrl('/cook/7?step=2', { replaceUrl: true }); // a change of step, as "Next" makes it
      await stable();
      expect(link(root, text('cook.quit')).href()).toBe('/recipes/7');
      link(root, text('cook.quit')).click();
      await vi.waitFor(() => expect(router.url).toBe('/recipes/7'));
      await back(stable);
      expect(router.url).toBe('/recipes');
    });

    // kitchen/T02 AC-2, end review K1
    it('and the "Quit" link of a failed opening', async () => {
      const { root, router, stable } = await fromTheCard({ statusRecipe: 'error', errorRecipe: appError(500) });
      link(root, text('cook.quit')).click();
      await vi.waitFor(() => expect(router.url).toBe('/recipes/7'));
      await back(stable);
      expect(router.url).toBe('/recipes');
    });

    // kitchen/T02 AC-2
    it('opened otherwise (its address, a reload, another page): leaving replaces it by the card, Back never reopens it', async () => {
      const { root, router, stable } = await open('/cook/7?step=3', CookContainer, loaded);
      await router.navigateByUrl('/recipes');
      await router.navigateByUrl('/cook/7?step=3'); // from the list, not from the card
      await stable();
      button(root, text('cook.finish')).press();
      await vi.waitFor(() => expect(router.url).toBe('/recipes/7'));
      await back(stable);
      expect(router.url).toBe('/recipes');

      TestBed.resetTestingModule();
      const cold = await open('/cook/7?step=2', CookContainer, loaded);
      link(cold.root, text('cook.quit')).click();
      await vi.waitFor(() => expect(cold.router.url).toBe('/recipes/7'));
      expect(TestBed.inject(Location).path()).toBe('/recipes/7'); // the kitchen mode's entry was replaced

      TestBed.resetTestingModule();
      const failed = await open('/cook/7', CookContainer, { statusRecipe: 'error', errorRecipe: appError(500) });
      await failed.router.navigateByUrl('/recipes');
      await failed.router.navigateByUrl('/cook/7');
      await failed.stable();
      link(failed.root, text('cook.quit')).click();
      await vi.waitFor(() => expect(failed.router.url).toBe('/recipes/7'));
      await back(failed.stable);
      expect(failed.router.url).toBe('/recipes');
    });
  });

  // AC-3
  it('the focus is never lost when its button goes away (Previous on reaching the ingredients)', async () => {
    const { root, router, stable } = await open('/cook/7?step=1', CookContainer, loaded);
    const previous = button(root, text('cook.previous'));
    previous.element.focus();
    previous.press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=0'));
    await stable();
    expect(button(root, text('cook.next')).hasFocus()).toBe(true);
  });

  // AC-4
  it('"Ingredients" on a step opens them in a panel; closing it (button or Escape) gives the focus back, same step', async () => {
    const { root, router, stable } = await open('/cook/7?step=2', CookContainer, loaded);
    const opener = button(root, text('cook.ingredients'));
    opener.element.focus();
    opener.press();
    await stable();
    const p = panel(root);
    expect(p.isOpen()).toBe(true);
    expect(p.title()).toBe(text('cook.ingredients'));
    expect(lines(p.element)).toEqual(['200 g farine', '0,5 citron', 'sel']);
    expect(p.close().name).toBe(text('cook.closeIngredients'));
    key('ArrowRight'); // the panel is open: the step does not change behind it
    p.escape();
    await stable();
    expect(p.isOpen()).toBe(false);
    expect(opener.hasFocus()).toBe(true);
    opener.press();
    await stable();
    p.close().press();
    await stable();
    expect(p.isOpen()).toBe(false);
    expect(opener.hasFocus()).toBe(true);
    expect(router.url).toBe('/cook/7?step=2');
    expect(stepText(root)).toBe('Cuire.');
  });

  // AC-11
  it('servings − / +: quantities in proportion, in the address; the recipe’s own servings leave it', async () => {
    const { facade, root, router, stable } = await open('/cook/7', CookContainer, loaded);
    const servings = () => stepper(root, text('cook.servings.label'));
    expect(servings().isAnnounced()).toBe(true);
    servings().increase().press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?servings=5'));
    servings().increase().press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?servings=6'));
    await stable();
    expect(servings().value()).toBe(text('common.servings.other', { number: 6 }));
    expect(lines(root)).toEqual(['300 g farine', '0,75 citron', 'sel']);
    expect(root.querySelector('.original')?.textContent?.trim()).toBe(
      text('cook.servings.original', { servings: text('common.servings.other', { number: 4 }) }),
    );
    expect(facade.recipe()?.ingredients[0].quantity).toBe(200); // the recipe is not changed
    await router.navigateByUrl('/cook/7?servings=5');
    await stable();
    servings().decrease().press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7'));
    await stable();
    expect(root.querySelector('.original')).toBeNull();
  });

  // AC-11
  it('servings in the panel too; 3 decimals at most; bounds 1 and 100; an unreadable value is the recipe’s', async () => {
    const { root, router, stable } = await open('/cook/7?step=1&servings=3', CookContainer, loaded);
    button(root, text('cook.ingredients')).press();
    await stable();
    const p = panel(root);
    expect(lines(p.element)).toEqual(['150 g farine', '0,375 citron', 'sel']);
    stepper(p.element, text('cook.servings.label')).decrease().press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=1&servings=2'));
    await router.navigateByUrl('/cook/7?step=1&servings=1');
    await stable();
    expect(stepper(root, text('cook.servings.label')).decrease().isDisabled()).toBe(true);
    await router.navigateByUrl('/cook/7?step=0&servings=100');
    await stable();
    expect(stepper(root, text('cook.servings.label')).increase().isDisabled()).toBe(true);
    expect(lines(root)[0]).toBe(`${(5000).toLocaleString('fr-FR')} g farine`);
    await router.navigateByUrl('/cook/7?step=0&servings=abc');
    await stable();
    expect(lines(root)).toEqual(['200 g farine', '0,5 citron', 'sel']);
    await router.navigateByUrl('/cook/7?step=0&servings=101');
    await stable();
    expect(stepper(root, text('cook.servings.label')).value()).toBe(text('common.servings.other', { number: 4 }));
  });

  // AC-11
  it('one serving reads in the singular; step text is never recalculated', async () => {
    const { root, stable } = await open('/cook/7?step=1&servings=1', CookContainer, loaded);
    expect(stepText(root)).toBe('Mélanger.\nLaisser reposer.');
    button(root, text('cook.ingredients')).press();
    await stable();
    expect(stepper(root, text('cook.servings.label')).value()).toBe(text('common.servings.one', { number: 1 }));
  });

  // AC-6
  it('the place is in the address: out of bounds → the last step, unreadable → the ingredients', async () => {
    const { root, router, stable } = await open('/cook/7?step=99', CookContainer, loaded);
    expect(h2(root)).toBe(text('cook.step', { number: 3, total: 3 }));
    expect(button(root, text('cook.finish'))).toBeTruthy();
    button(root, text('cook.previous')).press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=2'));
    for (const raw of ['abc', '-1', '1.5', '']) {
      await router.navigateByUrl(`/cook/7?step=${raw}`);
      await stable();
      expect(h2(root)).toBe(text('cook.ingredients'));
    }
  });

  // AC-8
  it('"Quit" is always there and goes back to the recipe card', async () => {
    const { root } = await open('/cook/7?step=2', CookContainer, loaded);
    expect(link(root, text('cook.quit')).href()).toBe('/recipes/7');
    const loading = await reopen('/cook/7', { statusRecipe: 'loading' });
    expect(link(loading, text('cook.quit')).href()).toBe('/recipes/7');
  });

  // AC-8
  it('loading: the indicator after 300 ms', async () => {
    vi.useFakeTimers();
    try {
      const { root, harness } = await open('/cook/7', CookContainer, { statusRecipe: 'loading' });
      vi.advanceTimersByTime(300);
      harness.fixture.detectChanges();
      expect(loadingVisible(root)).toBe(true);
      expect(root.textContent).toContain(text('cook.loading'));
    } finally {
      vi.useRealTimers();
    }
  });

  // AC-8
  it('404, or an id that is not a number: "recipe missing" and back to my recipes', async () => {
    const { facade, root } = await open('/cook/abc', CookContainer, {
      statusRecipe: 'error',
      errorRecipe: appError(404, 'recipe_not_found'),
    });
    expect(facade.callsOf('select')).toEqual([[Number.NaN]]);
    expect(h1(root)).toBe(text('cook.missing'));
    expect(link(root, text('cook.backToList')).href()).toBe('/recipes');
  });

  // AC-8
  it('unreachable or 500: "Could not open the recipe.", "Retry" asks again, "Quit" stays', async () => {
    const { facade, root } = await open('/cook/7', CookContainer, {
      statusRecipe: 'error',
      errorRecipe: appError(500),
    });
    expect(h1(root)).toBe(text('cook.error'));
    expect(link(root, text('cook.quit')).href()).toBe('/recipes/7');
    expect(link(root, text('cook.backToList')).href()).toBe('/recipes');
    button(root, text('common.retry')).press();
    expect(facade.callsOf('select')).toEqual([[7], [7]]);
  });

  // AC-5
  it('the screen may sleep: a discreet message says so, and the kitchen mode works on', async () => {
    const { root, router } = await open('/cook/7', CookContainer, {
      ...loaded,
      screenWake: 'unavailable',
    });
    expect(sleepNote(root)).toBe(text('cook.screenMaySleep'));
    expect(textsMessages(root)).toEqual([]); // a muted line, not a feedback box
    button(root, text('cook.next')).press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=1'));
    const held = await reopen('/cook/7', { ...loaded, screenWake: 'held' });
    expect(sleepNote(held)).toBeUndefined();
  });

  // AC-5
  it('leaving the kitchen mode forgets the recipe and lets the screen sleep (reset)', async () => {
    const { facade, router } = await open('/cook/7', CookContainer, loaded);
    expect(facade.callsOf('reset')).toEqual([]);
    await router.navigateByUrl('/recipes/7');
    expect(facade.callsOf('reset')).toEqual([[]]);
  });

  // AC-9
  it('the document title stays the recipe’s after a change of step or servings', async () => {
    const { root, router, stable } = await open('/cook/7', CookContainer, loaded);
    button(root, text('cook.next')).press();
    await vi.waitFor(() => expect(router.url).toBe('/cook/7?step=1'));
    await stable();
    expect(TestBed.inject(Title).getTitle()).toBe('Crêpes');
    await router.navigateByUrl('/cook/7?step=1&servings=6');
    await stable();
    expect(TestBed.inject(Title).getTitle()).toBe('Crêpes');
  });

  // screen-arrival/T01 AC-6
  it('another recipe in the address (/cook/7 → /cook/8) closes the ingredients panel', async () => {
    const { facade, root, router, stable } = await open('/cook/7?step=2', CookContainer, loaded);
    button(root, text('cook.ingredients')).press();
    await stable();
    expect(panel(root).isOpen()).toBe(true);
    await router.navigateByUrl('/cook/8?step=2');
    await stable();
    expect(facade.callsOf('select')).toEqual([[7], [8]]);
    expect(panel(root).isOpen()).toBe(false);
  });

  it('the focus goes to the heading on arrival', async () => {
    const { root, stable } = await open('/cook/7', CookContainer, loaded);
    await stable();
    await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('h1')));
  });
});

/** Opens another address in a fresh test module. */
async function reopen(url: string, state: Parameters<typeof open>[2]): Promise<HTMLElement> {
  TestBed.resetTestingModule();
  return (await open(url, CookContainer, state)).root;
}

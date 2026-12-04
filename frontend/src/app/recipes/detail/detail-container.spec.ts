import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { appError } from '@app/shared-state/core';
import { DialogHarness, button, dialogOpen, link, textsMessages } from '@app/ui-wrapper/testing';
import { Announcer } from '../../core/announcements/announcer';
import { text } from '../../core/i18n/transloco-test';
import { open, recipe } from '../screens.testing';
import { DetailContainer } from './detail-container';

/** The confirmation open now (the card holds two: the recipe's and a photo's). */
function opened(root: Element): DialogHarness {
  const open = dialogOpen(root);
  if (!open) throw new Error('No confirmation open');
  return open;
}

describe('Recipe detail', () => {
  const loaded = { statusRecipe: 'success' as const, recipe: recipe() };

  it('opens the recipe of the address and shows it', async () => {
    const { facade, root } = await open('/recipes/7', DetailContainer, loaded);
    expect(facade.callsOf('select')).toEqual([[7]]);
    expect(root.querySelector('h1')?.textContent).toContain('Crêpes');
    expect(root.textContent).toContain(text('common.servings.other', { number: 4 }));
    expect([...root.querySelectorAll('ul.ingredients li')].map((li) => li.textContent?.trim())).toEqual(['200 g farine', '0,5 citron', 'sel']);
    const steps = [...root.querySelectorAll('ol li')].map((li) => li.textContent?.trim());
    expect(steps).toEqual(['Mélanger.\nLaisser reposer.', 'Cuire.']);
    expect(link(root, text('detail.edit')).href()).toBe('/recipes/7/edit');
    // kitchen/T01 AC-1: "Cook" is the card's main action and opens the kitchen mode of this recipe
    const cook = link(root, text('detail.cook'));
    expect(cook.href()).toBe('/cook/7');
    expect(cook.element.classList).toContain('link--main');
    expect(link(root, text('detail.edit')).element.classList).toContain('link--secondary');
    // nutrition/T02 AC-1: "Nutritional values", a secondary link after the steps and before "Delete"
    const nutrition = link(root, text('detail.nutrition'));
    expect(nutrition.href()).toBe('/nutrition/7');
    expect(nutrition.element.classList).toContain('link--secondary');
    expect(nutrition.element.closest('ui-bar-actions')).toBeNull();
    const order = (a: Element, b: Element) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(order(root.querySelector('ol.steps')!, nutrition.element)).toBeTruthy();
    expect(order(nutrition.element, button(root, text('detail.deleteButton')).element)).toBeTruthy();
    expect(root.querySelectorAll('.link--main, .button--main')).toHaveLength(1); // "Cook" stays the one main action
    expect(link(root, text('common.myRecipes')).href()).toBe('/recipes');
    expect(button(root, text('detail.deleteButton'))).toBeTruthy();
    expect(TestBed.inject(Title).getTitle()).toBe('Crêpes');
  });

  // AC-3
  it('shows the category and the tags, each a link to the list filtered on it', async () => {
    const { root } = await open('/recipes/7', DetailContainer, {
      ...loaded,
      recipe: recipe({ category: 'dessert', tags: ['été', 'fait maison'] }),
    });
    expect(root.querySelector('.servings')?.textContent).toContain(text('categories.dessert'));
    expect(link(root, 'été').href()).toBe('/recipes?tag=%C3%A9t%C3%A9');
    expect(link(root, 'fait maison').href()).toBe('/recipes?tag=fait%20maison');
  });

  it('404, or an id that is not a number: "recipe missing" and a link to the list', async () => {
    const { facade, root } = await open('/recipes/abc', DetailContainer, {
      statusRecipe: 'error',
      errorRecipe: appError(404, 'recipe_not_found'),
    });
    expect(facade.callsOf('select')).toEqual([[Number.NaN]]);
    expect(root.querySelector('h1')?.textContent).toContain(text('detail.missing'));
    expect(link(root, text('detail.backToList')).href()).toBe('/recipes');
  });

  it('unreachable or 500: "Could not open the recipe." and "Retry"', async () => {
    const { facade, root } = await open('/recipes/7', DetailContainer, { statusRecipe: 'error', errorRecipe: appError(500) });
    expect(root.querySelector('h1')?.textContent).toContain(text('detail.error'));
    button(root, text('common.retry')).press();
    expect(facade.callsOf('select')).toEqual([[7], [7]]);
  });

  it('delete: asks first, focus on "Cancel"; cancelling changes nothing and gives the focus back', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, loaded);
    const deleting = button(root, text('detail.deleteButton'));
    deleting.element.focus();
    deleting.press();
    await stable();
    const d = opened(root);
    expect(d.isOpen()).toBe(true);
    expect(d.title()).toBe(text('detail.delete.title', { title: 'Crêpes' }));
    expect(d.text()).toBe(text('detail.delete.text'));
    expect(d.button(text('detail.delete.cancel')).hasFocus()).toBe(true);
    d.button(text('detail.delete.cancel')).press();
    await stable();
    expect(dialogOpen(root)).toBeNull();
    expect(deleting.hasFocus()).toBe(true);
    expect(facade.callsOf('remove')).toEqual([]);
  });

  it('delete: Escape closes without acting', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, loaded);
    button(root, text('detail.deleteButton')).press();
    await stable();
    opened(root).escape();
    await stable();
    expect(dialogOpen(root)).toBeNull();
    expect(facade.callsOf('remove')).toEqual([]);
  });

  it('delete confirmed: removes, back to the list, "Recipe deleted" announced', async () => {
    const { facade, root, router, stable } = await open('/recipes/7', DetailContainer, loaded);
    const announcement = vi.spyOn(TestBed.inject(Announcer), 'announce');
    button(root, text('detail.deleteButton')).press();
    await stable();
    opened(root).button(text('detail.delete.confirm')).press();
    await vi.waitFor(() => expect(router.url).toBe('/recipes'));
    expect(facade.callsOf('remove')).toEqual([[7]]);
    expect(announcement).toHaveBeenCalledWith('list.deleted');
  });

  it('delete: a double press sends one request', async () => {
    const { facade, root, stable } = await open('/recipes/7', DetailContainer, loaded);
    let end!: (ok: boolean) => void;
    facade.responseRemove = () => {
      facade.statusDelete.set('loading');
      return new Promise((ok) => (end = ok));
    };
    button(root, text('detail.deleteButton')).press();
    await stable();
    const confirm = opened(root).button(text('detail.delete.confirm'));
    confirm.press();
    await stable();
    confirm.press();
    expect(facade.callsOf('remove')).toHaveLength(1);
    expect(confirm.isBusy()).toBe(true);
    end(true);
  });

  it('delete failed: the dialog closes, the card stays, the message says so', async () => {
    const { facade, root, router, stable } = await open('/recipes/7', DetailContainer, loaded);
    facade.responseRemove = async () => {
      facade.statusDelete.set('error');
      facade.errorDelete.set(appError(500, 'internal_error'));
      return false;
    };
    const deleting = button(root, text('detail.deleteButton'));
    deleting.press();
    await stable();
    opened(root).button(text('detail.delete.confirm')).press();
    await vi.waitFor(() => expect(dialogOpen(root)).toBeNull());
    await stable();
    expect(router.url).toBe('/recipes/7');
    expect(textsMessages(root)).toContain(text('detail.delete.failure'));
    expect(root.querySelector('h1')?.textContent).toContain('Crêpes');
    expect(deleting.hasFocus()).toBe(true);
  });

  it('a removal finishing after the person left neither navigates nor announces', async () => {
    const { facade, root, router, stable } = await open('/recipes/7', DetailContainer, loaded);
    const announcement = vi.spyOn(TestBed.inject(Announcer), 'announce');
    let end!: (ok: boolean) => void;
    facade.responseRemove = () => new Promise((ok) => (end = ok));
    button(root, text('detail.deleteButton')).press();
    await stable();
    opened(root).button(text('detail.delete.confirm')).press();
    expect(await router.navigateByUrl('/elsewhere')).toBe(true);
    const navigation = vi.spyOn(router, 'navigate');
    end(true);
    await stable();
    expect(router.url).toBe('/elsewhere');
    expect(navigation).not.toHaveBeenCalled();
    expect(announcement).not.toHaveBeenCalled();
  });
});

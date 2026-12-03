import { aButton, button, loadingVisible, link, messages } from '@app/ui-wrapper/testing';
import { text } from '../../core/i18n/transloco-test';
import { open } from '../screens.testing';
import { ListContainer } from './list-container';

const summary = (id: number, title: string, servings: number) => ({ id, title, servings, editedAt: '' });

describe('My recipes (list)', () => {
  it('loads the list on arrival and shows each recipe, in the API order, with its servings', async () => {
    const { facade, root } = await open('/recipes', ListContainer, {
      statusList: 'success',
      list: [summary(2, 'Tarte', 1), summary(1, 'Crêpes', 4)],
    });
    expect(facade.callsOf('load')).toHaveLength(1);
    const cards = [...root.querySelectorAll('li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim());
    const tarte = `Tarte ${text('common.servings.one', { number: 1 })}`;
    expect(cards).toEqual([tarte, `Crêpes ${text('common.servings.other', { number: 4 })}`]);
    expect(link(root, tarte).href()).toBe('/recipes/2');
    expect(link(root, text('list.new')).href()).toBe('/recipes/new');
    expect(root.querySelector('h1')?.textContent).toContain(text('list.title'));
  });

  it('shows a 120-character title whole', async () => {
    const long = 'Gâteau '.repeat(17).slice(0, 120);
    const { root } = await open('/recipes', ListContainer, { statusList: 'success', list: [summary(1, long, 2)] });
    expect(root.querySelector('li')?.textContent).toContain(long);
  });

  it('empty: says so and offers one button, "Add my first recipe"', async () => {
    const { root } = await open('/recipes', ListContainer, { statusList: 'success', list: [] });
    expect(root.textContent).toContain(text('list.empty'));
    expect(link(root, text('list.addFirst')).href()).toBe('/recipes/new');
    expect(() => link(root, text('list.new'))).toThrow();
  });

  it('error: the message and "Retry", which loads again', async () => {
    const { facade, root } = await open('/recipes', ListContainer, { statusList: 'error' });
    expect(messages(root)[0].text()).toContain(text('list.error'));
    expect(messages(root)[0].role()).toBe('alert');
    button(root, text('common.retry')).press();
    expect(facade.callsOf('load')).toHaveLength(2);
  });

  it('loading: shows the indicator only after 300 ms', async () => {
    const start = performance.now();
    const { root, harness } = await open('/recipes', ListContainer, { statusList: 'loading' });
    expect(loadingVisible(root)).toBe(false);
    await vi.waitFor(() => {
      harness.fixture.detectChanges();
      expect(loadingVisible(root)).toBe(true);
    });
    expect(performance.now() - start).toBeGreaterThanOrEqual(300);
    expect(aButton(root, text('common.retry'))).toBe(false);
  });

  it('after "Retry" the focus goes to the heading, not to the page', async () => {
    const { facade, root, stable } = await open('/recipes', ListContainer, { statusList: 'error' });
    const retry = button(root, text('common.retry'));
    retry.element.focus();
    retry.press();
    facade.statusList.set('success');
    facade.list.set([summary(1, 'Crêpes', 4)]);
    await stable();
    await vi.waitFor(() => expect(document.activeElement).toBe(root.querySelector('h1')));
  });

  it('more pages: "See more recipes" asks for the next page; hidden when none is left', async () => {
    const { facade, root, stable } = await open('/recipes', ListContainer, {
      statusList: 'success',
      list: [summary(1, 'Crêpes', 4)],
      hasMore: true,
    });
    button(root, text('list.more')).press();
    expect(facade.callsOf('load')).toEqual([[], ['next']]);

    facade.statusMore.set('loading');
    await stable();
    expect(button(root, text('list.moreLoading')).isBusy()).toBe(true);

    facade.statusMore.set('success');
    facade.hasMore.set(false);
    facade.list.set([summary(1, 'Crêpes', 4), summary(2, 'Tarte', 1)]);
    await stable();
    expect(root.querySelectorAll('li')).toHaveLength(2);
    expect(aButton(root, text('list.more'))).toBe(false);
  });

  it('a next page that failed: the recipes stay, an alert says so, the button tries again', async () => {
    const { facade, root } = await open('/recipes', ListContainer, {
      statusList: 'success',
      list: [summary(1, 'Crêpes', 4)],
      hasMore: true,
      statusMore: 'error',
    });
    expect(root.querySelectorAll('li')).toHaveLength(1);
    expect(messages(root)[0].text()).toContain(text('list.moreError'));
    expect(messages(root)[0].role()).toBe('alert');
    button(root, text('list.more')).press();
    expect(facade.callsOf('load')).toEqual([[], ['next']]);
  });
});

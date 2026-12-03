import { aButton, button, field, linkTexts, loadingVisible, link, messages } from '@app/ui-wrapper/testing';
import { text } from '../../core/i18n/transloco-test';
import { open } from '../screens.testing';
import { ListContainer } from './list-container';
import { NO_FILTER, RecipeCategory } from '../state/recipes';

const summary = (id: number, title: string, servings: number, category: RecipeCategory = 'main', tags: string[] = []) => ({
  id,
  title,
  servings,
  category,
  tags,
  editedAt: '',
});

describe('My recipes (list)', () => {
  it('loads the list on arrival and shows each recipe, in the API order, with its servings', async () => {
    const { facade, root } = await open('/recipes', ListContainer, {
      statusList: 'success',
      list: [summary(2, 'Tarte', 1), summary(1, 'Crêpes', 4)],
    });
    expect(facade.callsOf('load')).toHaveLength(1);
    const cards = [...root.querySelectorAll('.recipes li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim());
    const main = text('categories.main');
    const tarte = `Tarte ${main} · ${text('common.servings.one', { number: 1 })}`;
    expect(cards).toEqual([tarte, `Crêpes ${main} · ${text('common.servings.other', { number: 4 })}`]);
    expect(link(root, tarte).href()).toBe('/recipes/2');
    expect(link(root, text('list.new')).href()).toBe('/recipes/new');
    expect(root.querySelector('h1')?.textContent).toContain(text('list.title'));
  });

  it('shows a 120-character title whole', async () => {
    const long = 'Gâteau '.repeat(17).slice(0, 120);
    const { root } = await open('/recipes', ListContainer, { statusList: 'success', list: [summary(1, long, 2)] });
    expect(root.querySelector('.recipes li')?.textContent).toContain(long);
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
    expect(facade.callsOf('load')).toEqual([['first', NO_FILTER], ['next']]);

    facade.statusMore.set('loading');
    await stable();
    expect(button(root, text('list.moreLoading')).isBusy()).toBe(true);

    facade.statusMore.set('success');
    facade.hasMore.set(false);
    facade.list.set([summary(1, 'Crêpes', 4), summary(2, 'Tarte', 1)]);
    await stable();
    expect(root.querySelectorAll('.recipes li')).toHaveLength(2);
    expect(aButton(root, text('list.more'))).toBe(false);
  });

  it('a next page that failed: the recipes stay, an alert says so, the button tries again', async () => {
    const { facade, root } = await open('/recipes', ListContainer, {
      statusList: 'success',
      list: [summary(1, 'Crêpes', 4)],
      hasMore: true,
      statusMore: 'error',
    });
    expect(root.querySelectorAll('.recipes li')).toHaveLength(1);
    expect(messages(root)[0].text()).toContain(text('list.moreError'));
    expect(messages(root)[0].role()).toBe('alert');
    button(root, text('list.more')).press();
    expect(facade.callsOf('load')).toEqual([['first', NO_FILTER], ['next']]);
  });

  // AC-3
  it('each card shows its category and its tags', async () => {
    const { root } = await open('/recipes', ListContainer, {
      statusList: 'success',
      list: [summary(1, 'Tarte', 6, 'dessert', ['été', 'rapide'])],
    });
    const card = root.querySelector('.recipes li')?.textContent?.replace(/\s+/g, ' ');
    expect(card).toContain(text('categories.dessert'));
    expect(card).toContain('été, rapide');
  });

  // AC-4, AC-6
  it('typing in the search puts the words in the address after a pause, once', async () => {
    const { facade, root, router, stable } = await open('/recipes', ListContainer, {
      statusList: 'success',
      list: [summary(1, 'Tarte', 6)],
    });
    const search = field(root, text('list.search'));
    expect(search.kind()).toBe('search');
    expect(search.hint()).toBe(text('list.searchHint'));
    search.type('tar');
    search.type('tarte pommes');
    expect(router.url).toBe('/recipes');
    await vi.waitFor(() => expect(router.url).toBe('/recipes?q=tarte%20pommes'));
    await stable();
    expect(facade.callsOf('load').at(-1)).toEqual(['first', { query: 'tarte pommes', category: null, tag: null }]);
    expect(facade.callsOf('load')).toHaveLength(2);
    expect(field(root, text('list.search')).value()).toBe('tarte pommes');
  });

  it('a space typed at the end stays in the box when the address catches up', async () => {
    const { root, router, stable } = await open('/recipes', ListContainer, { statusList: 'success', list: [summary(1, 'Tarte', 6)] });
    field(root, text('list.search')).type('tarte ');
    await vi.waitFor(() => expect(router.url).toBe('/recipes?q=tarte'));
    await stable();
    expect(field(root, text('list.search')).value()).toBe('tarte ');
  });

  // AC-5, AC-6
  it('the filters of the address load the list; the chips keep the others and the one in force removes itself', async () => {
    const { facade, root } = await open('/recipes?q=tarte&category=dessert&tag=%C3%89t%C3%A9', ListContainer, {
      statusList: 'success',
      list: [summary(1, 'Tarte', 6, 'dessert', ['été'])],
      tags: [{ name: 'rapide', recipes: 2 }, { name: 'été', recipes: 1 }],
    });
    expect(facade.callsOf('load')).toEqual([['first', { query: 'tarte', category: 'dessert', tag: 'été' }]]);
    expect(facade.callsOf('loadTags')).toHaveLength(1);
    expect(field(root, text('list.search')).value()).toBe('tarte');

    const dessert = link(root, text('categories.dessert'));
    expect(dessert.isCurrent()).toBe(true);
    expect(dessert.href()).toBe('/recipes?q=tarte&tag=%C3%A9t%C3%A9');
    expect(link(root, text('categories.main')).href()).toBe('/recipes?q=tarte&category=main&tag=%C3%A9t%C3%A9');
    expect(link(root, text('list.allCategories')).isCurrent()).toBe(false);

    expect(linkTexts(root, 'chip').slice(-2)).toEqual(['rapide', 'été']);
    expect(link(root, 'été').isCurrent()).toBe(true);
    expect(link(root, 'été').href()).toBe('/recipes?q=tarte&category=dessert');
    expect(link(root, 'rapide').href()).toBe('/recipes?q=tarte&category=dessert&tag=rapide');
  });

  it('an unknown category in the address filters nothing; a tag no recipe carries any more still shows, to remove it', async () => {
    const { facade, root } = await open('/recipes?category=pizza&tag=ancienne', ListContainer, {
      statusList: 'success',
      list: [],
      filter: { query: '', category: null, tag: 'ancienne' },
    });
    expect(facade.callsOf('load')).toEqual([['first', { query: '', category: null, tag: 'ancienne' }]]);
    expect(link(root, text('list.allCategories')).isCurrent()).toBe(true);
    expect(link(root, 'ancienne').isCurrent()).toBe(true);
  });

  // AC-7
  it('no result: says so and offers to show everything; the filters stay', async () => {
    const { root } = await open('/recipes?q=zzz', ListContainer, {
      statusList: 'success',
      list: [],
      filter: { query: 'zzz', category: null, tag: null },
    });
    expect(messages(root)[0].text()).toContain(text('list.noResult'));
    expect(link(root, text('list.clearFilters')).href()).toBe('/recipes');
    expect(field(root, text('list.search')).value()).toBe('zzz');
    expect(root.textContent).not.toContain(text('list.empty'));
    expect(link(root, text('list.new')).href()).toBe('/recipes/new');
  });

  it('no recipe at all: no search nor filters, only "Add my first recipe"', async () => {
    const { root } = await open('/recipes', ListContainer, { statusList: 'success', list: [] });
    expect(() => field(root, text('list.search'))).toThrow();
    expect(linkTexts(root, 'chip')).toEqual([]);
  });
});

import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FOCUS_BY_SCREEN, FocusArrival } from './focus-arrival';

/** A screen with a heading and a field, as the recipe list (search) is. */
@Component({ template: '<h1>Mes recettes</h1><input aria-label="search" />' })
class List {}

/** A screen whose link is shown only for some queries (as « Tout afficher » when nothing matches). */
@Component({ template: '<h1>Mes recettes</h1>@if (filtered()) {<a href="/search">Tout afficher</a>}' })
class Search {
  private readonly route = inject(ActivatedRoute);
  private readonly query = toSignal(this.route.queryParamMap);
  protected readonly filtered = computed(() => !!this.query()?.get('q'));
}

@Component({ template: '<h1>Crêpes</h1>' })
class Card {}

/** A screen that puts the focus itself (as the kitchen mode). */
@Component({ template: '<h1>Mode cuisine</h1><input aria-label="first" />' })
class OwnFocus {}

async function start() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'recipes', component: List },
        { path: 'recipes/:id', component: Card },
        { path: 'search', component: Search },
        { path: 'cook/:id', component: OwnFocus, data: { [FOCUS_BY_SCREEN]: true } },
      ]),
    ],
  });
  TestBed.inject(FocusArrival).start();
  const harness = await RouterTestingHarness.create();
  const root = harness.fixture.nativeElement as HTMLElement;
  if (!root.isConnected) document.body.appendChild(root);
  const go = async (url: string) => {
    await harness.navigateByUrl(url);
    await harness.fixture.whenStable();
  };
  return { root, go, router: TestBed.inject(Router) };
}

const heading = (root: HTMLElement) => root.querySelector('h1');
const field = (root: HTMLElement) => root.querySelector('input') as HTMLInputElement;

describe('FocusArrival', () => {
  afterEach(() => document.body.replaceChildren());

  // AC-3
  it('a change of path puts the focus on the new screen’s heading', async () => {
    const { root, go } = await start();
    await go('/recipes');
    await vi.waitFor(() => expect(document.activeElement).toBe(heading(root)));
    await go('/recipes/3');
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe('Crêpes'));
    field(root)?.focus(); // no field on the card: the focus stays on its heading
    await go('/recipes/4');
    await vi.waitFor(() => expect(document.activeElement).toBe(heading(root)));
  });

  // AC-1, AC-2
  it('a change of the query only (search, tags, category) leaves the focus where it is', async () => {
    const { root, go, router } = await start();
    await go('/recipes');
    await vi.waitFor(() => expect(document.activeElement).toBe(heading(root)));
    field(root).focus();
    await go('/recipes?q=creme');
    await go('/recipes?q=creme&tag=dessert&tag=hiver');
    await go('/recipes?category=dessert#top');
    await go('/recipes');
    expect(router.url).toBe('/recipes');
    expect(document.activeElement).toBe(field(root));
  });

  // AC-3
  it('a screen marked FOCUS_BY_SCREEN keeps the focus it puts itself', async () => {
    const { root, go } = await start();
    await go('/recipes');
    await go('/cook/7');
    field(root).focus();
    await go('/cook/8');
    expect(document.activeElement).toBe(field(root));
    await go('/recipes');
    await vi.waitFor(() => expect(document.activeElement).toBe(heading(root)));
  });

  // End review (mend): a query-only navigation whose control disappears must not leave the focus on <body>
  it('a change of the query only that removes the focused control puts the focus on the heading', async () => {
    const { root, go } = await start();
    await go('/search?q=zzqqxx-nothing');
    const showAll = root.querySelector('a') as HTMLAnchorElement;
    showAll.focus();
    expect(document.activeElement).toBe(showAll);
    await go('/search');
    expect(showAll.isConnected).toBe(false);
    await vi.waitFor(() => expect(document.activeElement).toBe(heading(root)));
  });
});

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { LIMITS, ListPage, RecipeFilter, RecipesFacade, cleanTag, isFiltered, isRecipeCategory } from '../state/recipes';
import { ListQuery, ListView, StateList, tagNamesOf } from './list-view';

/** Wait after the last key before the search runs: one request per pause, not one per letter. */
export const SEARCH_DELAY_MS = 300;

/**
 * "My recipes" (/recipes): loads the first page on arrival and on each change of the filter in the
 * address (`?q=&category=&tag=`), the next ones on demand, and the tags in use. Typing in the search
 * box writes `q` into the address after a pause (replacing the entry, so "back" leaves the list).
 */
@Component({
  selector: 'app-list-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ListView],
  template: `<app-list-view
    [state]="state()"
    [recipes]="facade.list()"
    [hasMore]="facade.hasMore()"
    [loadingMore]="facade.statusMore() === 'loading'"
    [moreFailed]="facade.statusMore() === 'error'"
    [query]="typed()"
    [filter]="filter()"
    [tagNames]="tagNames()"
    (retry)="retry()"
    (more)="more()"
    (searched)="search($event)"
  />`,
  styleUrl: '../screen.css',
})
export class ListContainer {
  /** `?q=`: the words searched. */
  readonly q = input<string>();
  /** `?category=`: a category code; an unknown one filters nothing. */
  readonly category = input<string>();
  /** `?tag=`: a tag, compared once cleaned (case and spaces). */
  readonly tag = input<string>();

  protected readonly facade = inject(RecipesFacade);

  /**
   * The filter in the address. The search is cut to the API's limit, so its `too_long` never shows:
   * only a pasted address can be longer, and a cut search still finds what the person meant.
   */
  protected readonly filter = computed<RecipeFilter>(
    () => {
      const category = this.category();
      const tag = cleanTag(this.tag() ?? '');
      return {
        query: (this.q() ?? '').trim().slice(0, LIMITS.query),
        category: isRecipeCategory(category) ? category : null,
        tag: tag || null,
      };
    },
    { equal: (a, b) => a.query === b.query && a.category === b.category && a.tag === b.tag },
  );

  /**
   * The text in the search box: follows the address, runs ahead of it while typing. When the address
   * catches up with what is typed (trimmed), the typed text stays: "tarte " keeps its space.
   */
  protected readonly typed = linkedSignal<string, string>({
    source: () => this.q() ?? '',
    computation: (q, previous) => (previous && previous.value.trim() === q.trim() ? previous.value : q),
  });

  protected readonly tagNames = computed(() => tagNamesOf(this.facade.tags(), this.filter().tag));

  protected readonly state = computed<StateList>(() => {
    const recipes = this.facade.list();
    switch (this.facade.statusList()) {
      case 'error':
        return 'error';
      case 'success':
        if (recipes.length > 0) return 'list';
        return isFiltered(this.facade.filter()) ? 'noResult' : 'empty';
      default:
        // reloading a list already known (after a removal, a new filter) keeps it on screen
        return recipes.length > 0 ? 'list' : 'loading';
    }
  });

  private readonly focus = inject(FocusArrival);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // effect: each filter of the address (the first one included) loads the list from its first page.
    effect(() => {
      const filter = this.filter();
      untracked(() => this.facade.load(ListPage.First, filter));
    });
    this.facade.loadTags();
    inject(DestroyRef).onDestroy(() => this.cancelSearch());
  }

  /** The next page is added below the recipes shown; the focus stays on the button. */
  protected more(): void {
    this.facade.load(ListPage.Next);
  }

  protected retry(): void {
    this.facade.load();
    this.facade.loadTags();
    // the "Retry" button that had the focus goes away: the focus goes to the heading
    afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
  }

  /** Puts the typed words in the address after a pause; the list follows the address. */
  protected search(text: string): void {
    this.typed.set(text);
    this.cancelSearch();
    this.timer = setTimeout(() => {
      this.timer = null;
      const query = text.trim();
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { [ListQuery.Search]: query || null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }, SEARCH_DELAY_MS);
  }

  private cancelSearch(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}

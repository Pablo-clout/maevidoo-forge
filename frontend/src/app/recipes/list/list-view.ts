import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LinkQuery, UiBarActions, UiButton, UiFieldText, UiLoading, UiLink, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';
import { RECIPE_CATEGORIES, RecipeCategory, RecipeFilter, RecipeSummary, TagSummary } from '../state/recipes';

/** What the list screen shows; `noResult` = nothing matches the filter (but recipes exist). */
export type StateList = 'loading' | 'error' | 'empty' | 'noResult' | 'list';

/** Query parameters of the list's address (`/recipes?q=…&category=…&tag=…`). */
export const ListQuery = {
  Search: 'q',
  Category: 'category',
  Tag: 'tag',
} as const;

/**
 * The list of recipes (presentational): a search box, the category and tag filters (links that
 * put the filter in the address; the one in force is marked and removes itself), title, category,
 * servings and tags of each recipe, its empty, no-result and error states, and "See more recipes"
 * while pages are left.
 */
@Component({
  selector: 'app-list-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, UiBarActions, UiButton, UiFieldText, UiLoading, UiLink, UiMessage, TranslocoPipe],
  template: `
    <app-header-screen [title]="'list.title' | transloco" [backToList]="false" />
    <div class="content">
      @if (state() !== 'empty') {
        <search class="filters">
          <ui-field-text
            [label]="'list.search' | transloco"
            [hint]="'list.searchHint' | transloco"
            [search]="true"
            [value]="query()"
            (valueChange)="searched.emit($event)"
          />
          <nav class="chips" [attr.aria-label]="'list.categories' | transloco">
            <ul>
              <li>
                <ui-link to="/recipes" variant="chip" [query]="linkTo(null, filter().tag)" [current]="filter().category === null">{{
                  'list.allCategories' | transloco
                }}</ui-link>
              </li>
              @for (category of categories; track category) {
                <li>
                  <ui-link
                    to="/recipes"
                    variant="chip"
                    [query]="linkTo(filter().category === category ? null : category, filter().tag)"
                    [current]="filter().category === category"
                    >{{ 'categories.' + category | transloco }}</ui-link
                  >
                </li>
              }
            </ul>
          </nav>
          @if (tagNames().length > 0) {
            <nav class="chips" [attr.aria-label]="'list.tags' | transloco">
              <ul>
                @for (tag of tagNames(); track tag) {
                  <li>
                    <ui-link
                      to="/recipes"
                      variant="chip"
                      [query]="linkTo(filter().category, filter().tag === tag ? null : tag)"
                      [current]="filter().tag === tag"
                      >{{ tag }}</ui-link
                    >
                  </li>
                }
              </ul>
            </nav>
          }
        </search>
      }
      @switch (state()) {
        @case ('loading') {
          <ui-loading [label]="'list.loading' | transloco" />
        }
        @case ('error') {
          <ui-message variant="error" announcement="alert">
            <p>{{ 'list.error' | transloco }}</p>
            <ui-button (press)="retry.emit()">{{ 'common.retry' | transloco }}</ui-button>
          </ui-message>
        }
        @case ('empty') {
          <p class="empty">{{ 'list.empty' | transloco }}</p>
        }
        @case ('noResult') {
          <ui-message variant="info" announcement="status">
            <p>{{ 'list.noResult' | transloco }}</p>
            <ui-link to="/recipes" variant="secondary">{{ 'list.clearFilters' | transloco }}</ui-link>
          </ui-message>
        }
        @case ('list') {
          <ul class="recipes">
            @for (recipe of recipes(); track recipe.id) {
              <li>
                <ui-link [to]="['/recipes', recipe.id]" variant="card" [fullWidth]="true">
                  <span class="recipe__title">{{ recipe.title }}</span>&ngsp;<span class="recipe__servings">{{
                    'categories.' + recipe.category | transloco
                  }}&ngsp;·&ngsp;{{
                    (recipe.servings < 2 ? 'common.servings.one' : 'common.servings.other') | transloco: { number: recipe.servings }
                  }}</span>
                  @if (recipe.tags.length > 0) {
                    &ngsp;<span class="recipe__tags">{{ recipe.tags.join(', ') }}</span>
                  }
                </ui-link>
              </li>
            }
          </ul>
          @if (moreFailed()) {
            <ui-message variant="error" announcement="alert">
              <p>{{ 'list.moreError' | transloco }}</p>
            </ui-message>
          }
          @if (hasMore()) {
            <ui-button [busy]="loadingMore()" [fullWidth]="true" (press)="more.emit()">{{
              (loadingMore() ? 'list.moreLoading' : 'list.more') | transloco
            }}</ui-button>
          }
        }
      }
    </div>
    <ui-bar-actions>
      @if (state() === 'empty') {
        <ui-link to="/recipes/new" variant="main" [fullWidth]="true">{{ 'list.addFirst' | transloco }}</ui-link>
      } @else {
        <ui-link to="/recipes/new" variant="main" [fullWidth]="true">{{ 'list.new' | transloco }}</ui-link>
      }
    </ui-bar-actions>
  `,
  styleUrl: '../screen.css',
})
export class ListView {
  readonly state = input.required<StateList>();
  readonly recipes = input<readonly RecipeSummary[]>([]);
  /** Whether a page of the list is left to load: shows "See more recipes". */
  readonly hasMore = input(false);
  readonly loadingMore = input(false);
  /** The last next page failed: says so above the button, which tries again. */
  readonly moreFailed = input(false);
  /** The text in the search box (may run ahead of the filter while typing). */
  readonly query = input('');
  /** The filter in force (from the address). */
  readonly filter = input.required<RecipeFilter>();
  /** The tags offered as filters, by name. */
  readonly tagNames = input<readonly string[]>([]);
  readonly retry = output<void>();
  readonly more = output<void>();
  /** The person typed in the search box. */
  readonly searched = output<string>();

  protected readonly categories = RECIPE_CATEGORIES;

  /** The address of the list with this category and tag, keeping the search in force. */
  protected linkTo(category: RecipeCategory | null, tag: string | null): LinkQuery {
    const query = this.filter().query.trim();
    return { [ListQuery.Search]: query || null, [ListQuery.Category]: category, [ListQuery.Tag]: tag };
  }
}

/** The tags to offer: those in use, plus the one in force if no recipe carries it any more. */
export function tagNamesOf(tags: readonly TagSummary[], current: string | null): string[] {
  const names = tags.map((t) => t.name);
  return current && !names.includes(current) ? [current, ...names] : names;
}

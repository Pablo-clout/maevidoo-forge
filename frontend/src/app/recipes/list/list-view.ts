import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LinkQuery, UiBarActions, UiButton, UiFieldChips, UiFieldText, UiLoading, UiLink, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';
import { PhotoPicker } from '../form/photo-picker';
import { RECIPE_CATEGORIES, RecipeCategory, RecipeFilter, RecipeSummary, photoAddress } from '../state/recipes';

/** What the list screen shows; `noResult` = nothing matches the filter (but recipes exist). */
export type StateList = 'loading' | 'error' | 'empty' | 'noResult' | 'list';

/** Query parameters of the list's address (`/recipes?q=…&category=…&tag=…`). */
export const ListQuery = {
  Search: 'q',
  Category: 'category',
  Tag: 'tag',
} as const;

/**
 * The list of recipes (presentational): a search box, the category filters (links that put the
 * category in the address; the one in force is marked and removes itself), the tag filter (chips with
 * suggestions: the list keeps the recipes that carry every chip), the cover thumbnail, title, category,
 * servings and tags of each recipe, its empty, no-result and error states, "See more recipes"
 * while pages are left, and in its bar « New recipe » and « Import from a photo ».
 */
@Component({
  selector: 'app-list-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, PhotoPicker, UiBarActions, UiButton, UiFieldChips, UiFieldText, UiLoading, UiLink, UiMessage, TranslocoPipe],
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
                <ui-link to="/recipes" variant="chip" [query]="linkTo(null)" [current]="filter().category === null">{{
                  'list.allCategories' | transloco
                }}</ui-link>
              </li>
              @for (category of categories; track category) {
                <li>
                  <ui-link
                    to="/recipes"
                    variant="chip"
                    [query]="linkTo(filter().category === category ? null : category)"
                    [current]="filter().category === category"
                    >{{ 'categories.' + category | transloco }}</ui-link
                  >
                </li>
              }
            </ul>
          </nav>
          <ui-field-chips
            [label]="'list.tags' | transloco"
            [hint]="'list.tagsHint' | transloco"
            [values]="filter().tags"
            [suggestions]="tagSuggestions()"
            [removeLabel]="removeTag"
            (valuesChange)="tagsChanged.emit($event)"
            (typed)="tagTyped.emit($event)"
          />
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
                  <span class="recipe">
                    <!-- the same slot on every card once one has a cover: the titles stay aligned -->
                    @if (withCovers()) {
                      <span class="recipe__cover">
                        @if (recipe.coverPhotoId !== null) {
                          <img [src]="thumbnail(recipe.id, recipe.coverPhotoId)" alt="" loading="lazy" decoding="async" />
                        }
                      </span>
                    }
                    <span class="recipe__text"
                      ><span class="recipe__title">{{ recipe.title }}</span>&ngsp;<span class="recipe__servings">{{
                        'categories.' + recipe.category | transloco
                      }}&ngsp;·&ngsp;{{
                        (recipe.servings < 2 ? 'common.servings.one' : 'common.servings.other') | transloco: { number: recipe.servings }
                      }}</span>
                      @if (recipe.tags.length > 0) {
                        &ngsp;<span class="recipe__tags">{{ recipe.tags.join(', ') }}</span>
                      }
                    </span>
                  </span>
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
      <!-- the picker opens here, on the press; the "new recipe" screen reads the picture chosen -->
      <app-photo-picker [fullWidth]="true" (picked)="photoPicked.emit($event)">{{ 'list.import' | transloco }}</app-photo-picker>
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
  /** The tags suggested for the text typed in the tag filter. */
  readonly tagSuggestions = input<readonly string[]>([]);
  readonly retry = output<void>();
  readonly more = output<void>();
  /** The person typed in the search box. */
  readonly searched = output<string>();
  /** The person added or removed a tag of the filter. */
  readonly tagsChanged = output<readonly string[]>();
  /** The person typed in the tag filter (empty after a pick): suggestions for it are wanted. */
  readonly tagTyped = output<string>();
  /** A picture was chosen with « Import from a photo »: the "new recipe" screen reads it. */
  readonly photoPicked = output<File>();

  protected readonly categories = RECIPE_CATEGORIES;
  /** Whether a recipe of the list has a cover: then every card keeps a slot for one. */
  protected readonly withCovers = computed(() => this.recipes().some((r) => r.coverPhotoId !== null));

  /** The cover's thumbnail; its text alternative is empty: the card's title names the link. */
  protected thumbnail(recipeId: number, photoId: number): string {
    return photoAddress(recipeId, photoId, 'thumbnail');
  }
  private readonly transloco = inject(TranslocoService);
  protected readonly removeTag = (tag: string): string => this.transloco.translate('list.removeTag', { tag });

  /** The address of the list with this category, keeping the search and the tags in force. */
  protected linkTo(category: RecipeCategory | null): LinkQuery {
    const query = this.filter().query.trim();
    const tags = this.filter().tags;
    return { [ListQuery.Search]: query || null, [ListQuery.Category]: category, [ListQuery.Tag]: tags.length ? tags : null };
  }
}

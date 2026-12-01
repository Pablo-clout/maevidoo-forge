import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiBarActions, UiButton, UiLoading, UiLink, UiMessage } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';
import { RecipeSummary } from '../state/recipes';

/** What the list screen shows. */
export type StateList = 'loading' | 'error' | 'empty' | 'list';

/** The list of recipes (presentational): title and servings of each, its empty and error states. */
@Component({
  selector: 'app-list-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, UiBarActions, UiButton, UiLoading, UiLink, UiMessage, TranslocoPipe],
  template: `
    <app-header-screen [title]="'list.title' | transloco" [backToList]="false" />
    <div class="content">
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
        @case ('list') {
          <ul class="recipes">
            @for (recipe of recipes(); track recipe.id) {
              <li>
                <ui-link [to]="['/recipes', recipe.id]" variant="card" [fullWidth]="true">
                  <span class="recipe__title">{{ recipe.title }}</span>&ngsp;<span class="recipe__servings">{{
                    (recipe.servings < 2 ? 'common.servings.one' : 'common.servings.other') | transloco: { number: recipe.servings }
                  }}</span>
                </ui-link>
              </li>
            }
          </ul>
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
  readonly retry = output<void>();
}

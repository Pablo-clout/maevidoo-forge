import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButton, UiLink, UiLoading } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';

/** How opening the nutrition screen went, when the recipe is not there to show. */
export const NutritionOpening = {
  Loading: 'loading',
  Missing: 'missing',
  Error: 'error',
} as const;
export type NutritionOpening = (typeof NutritionOpening)[keyof typeof NutritionOpening];

/**
 * The states of the nutrition screen before it can show the recipe — as on the recipe card: loading
 * (after 300 ms), not found (404 or an id that is not a number: back to my recipes), error with
 * "Retry" and back to my recipes. "Back to the recipe" stays at the top while loading and on error.
 * The heading says the state, so arriving on it (focus on the h1) reads it out.
 */
@Component({
  selector: 'app-nutrition-states',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiLink, UiLoading, TranslocoPipe],
  template: `
    <header class="top">
      @if (state() !== 'missing') {
        <ui-link [to]="['/recipes', recipeId()]" variant="back">{{ 'nutrition.back' | transloco }}</ui-link>
      }
    </header>
    <div class="content">
      @switch (state()) {
        @case ('loading') {
          <ui-loading [label]="'nutrition.loading' | transloco" />
        }
        @case ('missing') {
          <h1 tabindex="-1">{{ 'nutrition.missing' | transloco }}</h1>
          <div>
            <ui-link to="/recipes">{{ 'nutrition.backToList' | transloco }}</ui-link>
          </div>
        }
        @case ('error') {
          <h1 tabindex="-1">{{ 'nutrition.error' | transloco }}</h1>
          <div>
            <ui-button variant="main" (press)="retry.emit()">{{ 'common.retry' | transloco }}</ui-button>
          </div>
          <div>
            <ui-link to="/recipes">{{ 'nutrition.backToList' | transloco }}</ui-link>
          </div>
        }
      }
    </div>
  `,
  styleUrl: './nutrition.css',
})
export class NutritionStates {
  readonly state = input.required<NutritionOpening>();
  /** The recipe's id as written in the address, for "Back to the recipe". */
  readonly recipeId = input.required<string>();
  readonly retry = output<void>();
}

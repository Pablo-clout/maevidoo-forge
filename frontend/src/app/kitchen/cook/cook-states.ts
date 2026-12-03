import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButton, UiLink, UiLoading } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';

/** How opening the kitchen mode went, when the recipe is not there to show. */
export const CookOpening = {
  Loading: 'loading',
  Missing: 'missing',
  Error: 'error',
} as const;
export type CookOpening = (typeof CookOpening)[keyof typeof CookOpening];

/**
 * The states of the kitchen mode before it can show the recipe — as on the recipe card: loading
 * (after 300 ms), not found (404 or an id that is not a number: back to my recipes), error with
 * "Retry" and back to my recipes. "Quit" (back to the card) stays at the top while loading and on error. The heading says
 * the state, so arriving on it (focus on the h1) reads it out.
 */
@Component({
  selector: 'app-cook-states',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiLink, UiLoading, TranslocoPipe],
  template: `
    <header class="top">
      @if (state() !== 'missing') {
        <ui-link [to]="['/recipes', recipeId()]" variant="back">{{ 'cook.quit' | transloco }}</ui-link>
      }
    </header>
    <div class="content">
      @switch (state()) {
        @case ('loading') {
          <ui-loading [label]="'cook.loading' | transloco" />
        }
        @case ('missing') {
          <h1 class="title" tabindex="-1">{{ 'cook.missing' | transloco }}</h1>
          <div>
            <ui-link to="/recipes">{{ 'cook.backToList' | transloco }}</ui-link>
          </div>
        }
        @case ('error') {
          <h1 class="title" tabindex="-1">{{ 'cook.error' | transloco }}</h1>
          <div>
            <ui-button variant="main" (press)="retry.emit()">{{ 'common.retry' | transloco }}</ui-button>
          </div>
          <div>
            <ui-link to="/recipes">{{ 'cook.backToList' | transloco }}</ui-link>
          </div>
        }
      }
    </div>
  `,
  styleUrl: './cook.css',
})
export class CookStates {
  readonly state = input.required<CookOpening>();
  /** The recipe's id as written in the address, for "Quit". */
  readonly recipeId = input.required<string>();
  readonly retry = output<void>();
}

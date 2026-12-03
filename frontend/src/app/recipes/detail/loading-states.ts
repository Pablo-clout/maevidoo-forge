import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButton, UiLoading, UiLink } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { HeaderScreen } from '../header/header-screen';

/** How opening a recipe went, when it is not there to show. */
export type StateOpening = 'loading' | 'missing' | 'error';

/**
 * The states of a screen that opens one recipe (its card, its change form) before it can show it:
 * loading (after 300 ms), not found (404 or an id that is not a number), error with "Retry".
 * The heading says the state, so arriving on it (focus on the h1) reads it out.
 */
@Component({
  selector: 'app-states-loading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderScreen, UiButton, UiLoading, UiLink, TranslocoPipe],
  template: `
    @switch (state()) {
      @case ('loading') {
        <div class="content"><ui-loading [label]="'detail.loading' | transloco" /></div>
      }
      @case ('missing') {
        <app-header-screen [title]="'detail.missing' | transloco" />
        <div class="content">
          <ui-link to="/recipes">{{ 'detail.backToList' | transloco }}</ui-link>
        </div>
      }
      @case ('error') {
        <app-header-screen [title]="'detail.error' | transloco" />
        <div class="content">
          <div><ui-button (press)="retry.emit()">{{ 'common.retry' | transloco }}</ui-button></div>
        </div>
      }
    }
  `,
  styleUrl: '../screen.css',
})
export class LoadingStates {
  readonly state = input.required<StateOpening>();
  readonly retry = output<void>();
}

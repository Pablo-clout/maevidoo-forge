import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButton, UiLink, UiLoading } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';
import { Opening } from './opening';

/** The Transloco keys of a screen's opening states. */
export interface OpeningTexts {
  /** The link back to the recipe card, at the top while loading and on error ("Quit", "Back to the recipe"). */
  readonly back: string;
  readonly loading: string;
  readonly missing: string;
  readonly error: string;
  readonly backToList: string;
}

/**
 * The states of a recipe's screen (kitchen mode, nutrition) before it can show the recipe — as on the
 * recipe card: loading (after 300 ms), not found (404 or an id that is not a number: back to my
 * recipes), error with "Retry" and back to my recipes. The link back to the recipe card stays at the
 * top while loading and on error. The heading says the state, so arriving on it (focus on the h1) reads
 * it out. A screen sets `--opening-title-size` and `--opening-gap` to match its own look.
 */
@Component({
  selector: 'app-opening-states',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiLink, UiLoading, TranslocoPipe],
  template: `
    <header class="top">
      @if (state() !== 'missing') {
        <ui-link [to]="['/recipes', recipeId()]" variant="back" [replaceUrl]="replaceUrl()" [historyBack]="backInHistory()">{{ texts().back | transloco }}</ui-link>
      }
    </header>
    <div class="content">
      @switch (state()) {
        @case ('loading') {
          <ui-loading [label]="texts().loading | transloco" />
        }
        @case ('missing') {
          <h1 tabindex="-1">{{ texts().missing | transloco }}</h1>
          <div>
            <ui-link to="/recipes" [replaceUrl]="replaceUrl()">{{ texts().backToList | transloco }}</ui-link>
          </div>
        }
        @case ('error') {
          <h1 tabindex="-1">{{ texts().error | transloco }}</h1>
          <div>
            <ui-button variant="main" (press)="retry.emit()">{{ 'common.retry' | transloco }}</ui-button>
          </div>
          <div>
            <ui-link to="/recipes" [replaceUrl]="replaceUrl()">{{ texts().backToList | transloco }}</ui-link>
          </div>
        }
      }
    </div>
  `,
  styleUrl: './opening-states.css',
})
export class OpeningStates {
  readonly state = input.required<Opening>();
  /** The recipe's id as written in the address, for the link back to its card. */
  readonly recipeId = input.required<string>();
  readonly texts = input.required<OpeningTexts>();
  /** Leaving by these links replaces the screen in the history (the kitchen mode: Back does not reopen it). */
  readonly replaceUrl = input(false);
  /**
   * The recipe card is the page just before this screen in the history: the link back to it goes back
   * in the history rather than opening the card again (one Back then leaves the card).
   */
  readonly backInHistory = input(false);
  readonly retry = output<void>();
}

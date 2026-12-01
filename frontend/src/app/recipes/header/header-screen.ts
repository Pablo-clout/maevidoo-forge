import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiLink } from '@app/ui-wrapper';
import { TranslocoPipe } from '@jsverse/transloco';

/** Header of a recipes screen: the "My recipes" link back to the list (optional), then the h1. */
@Component({
  selector: 'app-header-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiLink, TranslocoPipe],
  template: `<header class="header">
    @if (backToList()) {
      <ui-link to="/recipes" variant="back">{{ 'common.myRecipes' | transloco }}</ui-link>
    }
    <h1 class="title" tabindex="-1">{{ title() }}</h1>
    <ng-content />
  </header>`,
  styles: `
    .header {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-2);
      max-width: calc(var(--colonne) + 2 * var(--gutter));
      margin: 0 auto;
      padding: var(--space-4) var(--gutter) 0;
    }
    .title {
      margin-top: var(--space-2);
    }
  `,
})
export class HeaderScreen {
  readonly title = input.required<string>();
  readonly backToList = input(true);
}

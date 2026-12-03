import { ChangeDetectionStrategy, Component, Injector, afterNextRender, computed, inject } from '@angular/core';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { ListPage, RecipesFacade } from '../state/recipes';
import { StateList, ListView } from './list-view';

/** "My recipes" (/recipes): loads the first page on arrival, the next ones on demand. */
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
    (retry)="retry()"
    (more)="more()"
  />`,
  styleUrl: '../screen.css',
})
export class ListContainer {
  protected readonly facade = inject(RecipesFacade);

  protected readonly state = computed<StateList>(() => {
    const recipes = this.facade.list();
    switch (this.facade.statusList()) {
      case 'error':
        return 'error';
      case 'success':
        return recipes.length === 0 ? 'empty' : 'list';
      default:
        // reloading a list already known (after a removal) keeps it on screen
        return recipes.length > 0 ? 'list' : 'loading';
    }
  });

  private readonly focus = inject(FocusArrival);
  private readonly injector = inject(Injector);

  constructor() {
    this.facade.load();
  }

  /** The next page is added below the recipes shown; the focus stays on the button. */
  protected more(): void {
    this.facade.load(ListPage.Next);
  }

  protected retry(): void {
    this.facade.load();
    // the "Retry" button that had the focus goes away: the focus goes to the heading
    afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
  }
}

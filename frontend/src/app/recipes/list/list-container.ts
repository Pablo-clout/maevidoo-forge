import { ChangeDetectionStrategy, Component, Injector, afterNextRender, computed, inject } from '@angular/core';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { RecipesFacade } from '../state/recipes';
import { StateList, ListView } from './list-view';

/** "My recipes" (/recipes): loads the list on arrival. */
@Component({
  selector: 'app-list-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ListView],
  template: `<app-list-view [state]="state()" [recipes]="facade.list()" (retry)="retry()" />`,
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

  protected retry(): void {
    this.facade.load();
    // the "Retry" button that had the focus goes away: the focus goes to the heading
    afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
  }
}

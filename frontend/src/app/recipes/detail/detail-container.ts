import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpStatus } from '@app/shared-state/core';
import { Announcer } from '../../core/announcements/announcer';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { TitleDocument } from '../../core/navigation/document-title';
import { RecipesFacade } from '../state/recipes';
import { StateOpening, LoadingStates } from './loading-states';
import { DetailView } from './detail-view';

/** "/recipes/:id" as a number; anything else is NaN (shown as not found). */
export function routeId(route: ActivatedRoute): number {
  const raw = route.snapshot.paramMap.get('id') ?? '';
  return /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}

/** Whether a recipe screen shows the recipe or one of its opening states. */
export function stateOpening(facade: RecipesFacade): StateOpening | null {
  if (facade.statusRecipe() === 'success' && facade.recipe()) return null;
  if (facade.statusRecipe() !== 'error') return 'loading';
  return facade.errorRecipe()?.status === HttpStatus.NotFound ? 'missing' : 'error';
}

/** A recipe's card (/recipes/:id): opens it, removes it after confirmation. */
@Component({
  selector: 'app-detail-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadingStates, DetailView],
  template: `
    @if (state(); as state) {
      <app-states-loading [state]="state" (retry)="retry()" />
    } @else if (facade.recipe(); as recipe) {
      <app-detail-view
        [recipe]="recipe"
        [confirmation]="confirmation()"
        [deleteInProgress]="facade.statusDelete() === 'loading'"
        [failureDelete]="facade.statusDelete() === 'error'"
        (requestDelete)="confirmation.set(true)"
        (cancelDelete)="confirmation.set(false)"
        (confirmDelete)="delete(recipe.id)"
      />
    }
  `,
  styleUrl: '../screen.css',
})
export class DetailContainer {
  protected readonly facade = inject(RecipesFacade);
  private readonly router = inject(Router);
  private readonly announcer = inject(Announcer);
  private readonly focus = inject(FocusArrival);
  private readonly id = routeId(inject(ActivatedRoute));
  protected readonly confirmation = signal(false);
  protected readonly state = computed(() => stateOpening(this.facade));
  private readonly view = viewChild(DetailView);
  /** Set when the screen is left: an answer arriving later no longer navigates nor shows anything. */
  private left = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.left = true));
    const title = inject(TitleDocument);
    // effect: the document title is the recipe's title once it is loaded.
    effect(() => {
      const recipe = this.facade.recipe();
      if (recipe && !this.state()) title.set(recipe.title);
    });
    this.facade.select(this.id);
  }

  private readonly injector = inject(Injector);

  protected retry(): void {
    this.facade.select(this.id);
    // once the error heading is gone, the focus goes to the heading that replaces it
    afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
  }

  protected async delete(id: number): Promise<void> {
    const deleted = await this.facade.remove(id);
    if (this.left) return;
    if (deleted) {
      this.confirmation.set(false);
      this.announcer.announce('list.deleted');
      await this.router.navigate(['/recipes']);
      return;
    }
    if (this.facade.statusDelete() === 'error') {
      // the dialog closes and gives the focus back to "Delete"; the card and the message stay
      this.confirmation.set(false);
      afterNextRender(() => this.view()?.focusDelete(), { injector: this.injector });
    }
  }
}

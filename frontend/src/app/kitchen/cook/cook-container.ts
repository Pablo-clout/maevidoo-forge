import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpStatus } from '@app/shared-state/core';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { TitleDocument } from '../../core/navigation/document-title';
import { CookingFacade, ScreenWake, screenFrom, servingsFrom } from '../state/cooking';
import { CookOpening, CookStates } from './cook-states';
import { CookView } from './cook-view';

/** "/cook/:id" as a number; anything else is NaN (shown as not found). */
export function idFrom(raw: string | undefined): number {
  return raw && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}

/**
 * The kitchen mode of a recipe (/cook/:id?step=&servings=): the screen and the servings live in the
 * address, so a reload or the browser history keeps the place. Changing them replaces the address
 * (history keeps one entry per visit: "Back" leaves the kitchen mode). Opens the recipe and keeps
 * the screen on through the facade; leaving forgets it and lets the screen sleep.
 */
@Component({
  selector: 'app-cook-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CookStates, CookView],
  template: `
    @if (opening(); as opening) {
      <app-cook-states [state]="opening" [recipeId]="id()" (retry)="retry()" />
    } @else if (facade.recipe(); as recipe) {
      <app-cook-view
        [recipe]="recipe"
        [screen]="screen()"
        [servings]="servingsChosen()"
        [panelOpen]="panelOpen()"
        [screenMaySleep]="facade.screenWake() === unavailable"
        (previous)="go(screen() - 1)"
        (next)="go(screen() + 1)"
        (finish)="finish(recipe.id)"
        (openPanel)="panelOpen.set(true)"
        (closePanel)="panelOpen.set(false)"
        (servingsChange)="chooseServings($event)"
      />
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 0 auto;
    }
  `,
})
export class CookContainer {
  /** Route parameter and query parameters, bound by the router. */
  readonly id = input.required<string>();
  readonly step = input<string>();
  readonly servings = input<string>();

  protected readonly facade = inject(CookingFacade);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly focus = inject(FocusArrival);
  private readonly injector = inject(Injector);
  private readonly view = viewChild(CookView);
  protected readonly unavailable = ScreenWake.Unavailable;
  protected readonly panelOpen = signal(false);
  /** Whether the focus was put on the heading of the screen arrived on. */
  private arrived = false;

  protected readonly opening = computed<CookOpening | null>(() => {
    if (this.facade.statusRecipe() === 'success' && this.facade.recipe()) return null;
    if (this.facade.statusRecipe() !== 'error') return CookOpening.Loading;
    return this.facade.errorRecipe()?.status === HttpStatus.NotFound ? CookOpening.Missing : CookOpening.Error;
  });
  protected readonly screen = computed(() => screenFrom(this.step(), this.facade.recipe()?.steps.length ?? 0));
  protected readonly servingsChosen = computed(() => servingsFrom(this.servings(), this.facade.recipe()?.servings ?? 1));

  constructor() {
    const title = inject(TitleDocument);
    // effect: opens the recipe of the address — again when the address names another one (the
    // router reuses this screen from /cook/7 to /cook/8).
    effect(() => {
      const id = idFrom(this.id());
      untracked(() => {
        this.arrived = false;
        this.facade.select(id);
      });
    });
    // effect: the document title is the recipe's title once loaded; on arrival the focus goes to
    // the heading of what is shown (the recipe, or the state that replaced it).
    effect(() => {
      const opening = this.opening();
      const recipe = this.facade.recipe();
      if (recipe && !opening) title.set(recipe.title);
      else title.translate('titles.cook');
      if (opening !== CookOpening.Loading && !this.arrived) {
        this.arrived = true;
        afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
      }
    });
    inject(DestroyRef).onDestroy(() => this.facade.reset());
  }

  protected retry(): void {
    this.arrived = false;
    this.facade.select(idFrom(this.id()));
  }

  /** Shows screen `screen` (0 = ingredients, n = step n), in place of the current one in the history. */
  protected async go(screen: number): Promise<void> {
    this.panelOpen.set(false);
    await this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { step: screen },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    afterNextRender(() => this.view()?.keepFocus(), { injector: this.injector });
  }

  /** The servings chosen go into the address; the recipe's own servings leave it. */
  protected chooseServings(servings: number): void {
    const own = this.facade.recipe()?.servings;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { servings: servings === own ? null : servings },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected finish(id: number): void {
    void this.router.navigate(['/recipes', id]);
  }
}

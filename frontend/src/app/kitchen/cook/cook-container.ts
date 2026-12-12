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
import { Location } from '@angular/common';
import { ActivatedRoute, Router, UrlTree } from '@angular/router';
import { TitleDocument } from '../../core/navigation/document-title';
import { ArrivalFocus, focusOnArrival, idFrom, openingOf } from '../../core/opening/opening';
import { OpeningStates, OpeningTexts } from '../../core/opening/opening-states';
import { CookingFacade, ScreenWake, screenFrom, servingsFrom } from '../state/cooking';
import { CookView } from './cook-view';

/** The texts of the kitchen mode's opening states. */
const OPENING_TEXTS: OpeningTexts = {
  back: 'cook.quit',
  loading: 'cook.loading',
  missing: 'cook.missing',
  error: 'cook.error',
  backToList: 'cook.backToList',
};

/**
 * The kitchen mode of a recipe (/cook/:id?step=&servings=): the screen and the servings live in the
 * address, so a reload or the browser history keeps the place. Changing them replaces the address
 * (history keeps one entry per visit: "Back" leaves the kitchen mode). Leaving it ("Quit", "Finish")
 * never leaves that entry behind the recipe card, so the phone's Back from the card does not reopen
 * it: opened from the card, it goes back in the history (the card is not there twice: one Back
 * leaves it); opened otherwise (its address, a reload), it replaces its entry by the card. Opens the
 * recipe and keeps the screen on through the facade; leaving forgets it and lets the screen sleep.
 */
@Component({
  selector: 'app-cook-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OpeningStates, CookView],
  template: `
    @if (opening(); as opening) {
      <app-opening-states
        [state]="opening"
        [recipeId]="id()"
        [texts]="openingTexts"
        [replaceUrl]="true"
        [backInHistory]="leaveByBack()"
        (retry)="retry()"
      />
    } @else if (facade.recipe(); as recipe) {
      <app-cook-view
        [recipe]="recipe"
        [screen]="screen()"
        [servings]="servingsChosen()"
        [panelOpen]="panelOpen()"
        [screenMaySleep]="facade.screenWake() === unavailable"
        [leaveByBack]="leaveByBack()"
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
      /* the opening states read as the kitchen mode's own headings */
      --opening-title-size: var(--text-sous-title);
      --opening-gap: var(--space-4);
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
  private readonly injector = inject(Injector);
  private readonly location = inject(Location);
  /**
   * The address the person came from when the kitchen mode opened (none when opened by its address or
   * a reload). Read once: the changes of step and servings are navigations too.
   */
  private readonly cameFrom = this.pathOf(this.router.currentNavigation()?.previousNavigation?.finalUrl);
  /**
   * The page just before the kitchen mode in the history is this recipe's card: leaving goes back to
   * it rather than opening it again. Every move inside the kitchen mode replaces its entry, so the
   * card stays just before it.
   */
  protected readonly leaveByBack = computed(
    () => this.cameFrom !== null && this.cameFrom === this.pathOf(this.router.createUrlTree(['/recipes', this.id()])),
  );
  private readonly view = viewChild(CookView);
  protected readonly unavailable = ScreenWake.Unavailable;
  protected readonly panelOpen = signal(false);
  protected readonly openingTexts = OPENING_TEXTS;

  protected readonly opening = computed(() =>
    openingOf(this.facade.statusRecipe(), this.facade.recipe(), this.facade.errorRecipe()),
  );
  /** On arrival the focus goes to the heading of what is shown (the recipe, or the state that replaced it). */
  private readonly arrival: ArrivalFocus;
  protected readonly screen = computed(() => screenFrom(this.step(), this.facade.recipe()?.steps.length ?? 0));
  protected readonly servingsChosen = computed(() => servingsFrom(this.servings(), this.facade.recipe()?.servings ?? 1));

  constructor() {
    const title = inject(TitleDocument);
    // effect: opens the recipe of the address — again when the address names another one (the
    // router reuses this screen from /cook/7 to /cook/8: the ingredients panel of the previous one closes).
    effect(() => {
      const id = idFrom(this.id());
      untracked(() => {
        this.arrival.again();
        this.panelOpen.set(false);
        this.facade.select(id);
      });
    });
    // created after the effect above, so an opening of another recipe re-arms it before it runs
    this.arrival = focusOnArrival(this.opening);
    // effect: the document title is the recipe's title once loaded.
    effect(() => {
      const opening = this.opening();
      const recipe = this.facade.recipe();
      if (recipe && !opening) title.set(recipe.title);
      else title.translate('titles.cook');
    });
    inject(DestroyRef).onDestroy(() => this.facade.reset());
  }

  protected retry(): void {
    this.arrival.again();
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

  /** Back to the recipe card: back in the history when it is the page before, else in place of the kitchen mode. */
  protected finish(id: number): void {
    if (this.leaveByBack()) this.location.back();
    else void this.router.navigate(['/recipes', id], { replaceUrl: true });
  }

  /** The path of an address, without its query or fragment; null for none. */
  private pathOf(url: UrlTree | undefined): string | null {
    return url ? this.router.serializeUrl(url).split(/[?#]/)[0] : null;
  }
}

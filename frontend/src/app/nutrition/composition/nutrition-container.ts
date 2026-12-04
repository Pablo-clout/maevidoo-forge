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
import { HttpStatus } from '@app/shared-state/core';
import { FocusArrival } from '../../core/navigation/focus-arrival';
import { TitleDocument } from '../../core/navigation/document-title';
import { Choice, CompositionFacade, Food, searchText } from '../state/composition';
import { FoodPicker } from './food-picker';
import { NutritionOpening, NutritionStates } from './nutrition-states';
import { NutritionView } from './nutrition-view';

/** The pause after the last key before a food search is sent (as the recipes' search). */
export const SEARCH_DELAY_MS = 300;

/** "/nutrition/:id" as a number; anything else is NaN (shown as not found). */
export function idFrom(raw: string | undefined): number {
  return raw && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}

/** A change of food that failed, kept to be sent again by "Retry". */
type Attempt = { readonly save: Choice } | { readonly remove: string };

/**
 * The nutrition screen of a recipe (/nutrition/:id): opens the recipe and its composition through the
 * facade; per serving or whole recipe (not in the address: nothing to keep on reload); pressing an
 * ingredient opens its food picker, prefilled with its name and searched at once; a choice is saved,
 * the panel closes, the values are computed again and the focus goes back to the ingredient.
 */
@Component({
  selector: 'app-nutrition-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FoodPicker, NutritionStates, NutritionView],
  template: `
    @if (opening(); as opening) {
      <app-nutrition-states [state]="opening" [recipeId]="id()" (retry)="retry()" />
    } @else if (facade.recipe(); as recipe) {
      <app-nutrition-view
        [recipe]="recipe"
        [composition]="facade.composition()"
        [statusComposition]="facade.statusComposition()"
        [whole]="whole()"
        (wholeChange)="whole.set($event)"
        (retry)="recompute()"
        (openIngredient)="openPicker($event)"
      />
      <app-food-picker
        [ingredient]="picked()"
        [query]="query()"
        [foods]="facade.foods()"
        [statusFoods]="facade.statusFoods()"
        [saving]="facade.statusChoice() === 'loading'"
        [savingCode]="savingCode()"
        [failed]="failed() !== null"
        (queryChange)="type($event)"
        (choose)="choose($event)"
        (automatic)="automatic()"
        (retrySave)="retrySave()"
        (retrySearch)="facade.search(query())"
        (dismiss)="closePicker()"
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
export class NutritionContainer {
  /** Route parameter, bound by the router. */
  readonly id = input.required<string>();

  protected readonly facade = inject(CompositionFacade);
  private readonly focus = inject(FocusArrival);
  private readonly injector = inject(Injector);
  private readonly view = viewChild(NutritionView);
  protected readonly whole = signal(false);
  /** The index of the ingredient whose food picker is open, or null. */
  private readonly pickedIndex = signal<number | null>(null);
  protected readonly query = signal('');
  protected readonly failed = signal<Attempt | null>(null);
  /** The food being saved (null while going back to the automatic choice). */
  protected readonly savingCode = signal<string | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Whether the focus was put on the heading of the screen arrived on. */
  private arrived = false;

  protected readonly opening = computed<NutritionOpening | null>(() => {
    if (this.facade.statusRecipe() === 'success' && this.facade.recipe()) return null;
    if (this.facade.statusRecipe() !== 'error') return NutritionOpening.Loading;
    return this.facade.errorRecipe()?.status === HttpStatus.NotFound ? NutritionOpening.Missing : NutritionOpening.Error;
  });
  protected readonly picked = computed(() => {
    const index = this.pickedIndex();
    return index === null ? null : (this.facade.composition()?.ingredients[index] ?? null);
  });

  constructor() {
    const title = inject(TitleDocument);
    // effect: opens the recipe of the address — again when the address names another one (the router
    // reuses this screen from /nutrition/7 to /nutrition/8).
    effect(() => {
      const id = idFrom(this.id());
      untracked(() => {
        this.arrived = false;
        this.closePicker(false);
        this.whole.set(false);
        this.facade.select(id);
      });
    });
    // effect: the document title names the recipe once loaded; on arrival the focus goes to the
    // heading of what is shown (the screen, or the state that replaced it).
    effect(() => {
      const opening = this.opening();
      const recipe = this.facade.recipe();
      if (recipe && !opening) title.translate('titles.nutritionOf', { title: recipe.title });
      else title.translate('titles.nutrition');
      if (opening !== NutritionOpening.Loading && !this.arrived) {
        this.arrived = true;
        afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.cancelSearch();
      this.facade.reset();
    });
  }

  protected retry(): void {
    this.arrived = false;
    this.facade.select(idFrom(this.id()));
  }

  /** "Retry" after a failed computation: the button goes away, the focus goes to the heading. */
  protected recompute(): void {
    this.facade.load();
    afterNextRender(() => this.focus.focusTitle(), { injector: this.injector });
  }

  /**
   * Opens the food picker of an ingredient, searched at once with its name. The foods of a previous
   * search are dropped first: they belong to another ingredient and must never be pressed for this one.
   */
  protected openPicker(index: number): void {
    const ingredient = this.facade.composition()?.ingredients[index];
    if (!ingredient) return;
    this.cancelSearch();
    this.facade.search('');
    this.failed.set(null);
    this.pickedIndex.set(index);
    this.query.set(searchText(ingredient.name));
    this.facade.search(this.query());
  }

  /** Closes the picker; the focus goes back to the ingredient it was opened from. */
  protected closePicker(refocus = true): void {
    const index = this.pickedIndex();
    this.cancelSearch();
    if (index !== null) this.facade.search(''); // drops the foods found and a search in flight
    this.pickedIndex.set(null);
    this.failed.set(null);
    if (refocus && index !== null) {
      afterNextRender(() => this.view()?.focusIngredient(index), { injector: this.injector });
    }
  }

  /** Searches what is typed after a pause; a new key restarts the pause. */
  protected type(text: string): void {
    this.query.set(text);
    this.cancelSearch();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.facade.search(text);
    }, SEARCH_DELAY_MS);
  }

  protected choose(food: Food): void {
    const ingredient = this.picked();
    if (ingredient) void this.send({ save: { ingredient: ingredient.name, foodCode: food.code } });
  }

  protected automatic(): void {
    const ingredient = this.picked();
    if (ingredient) void this.send({ remove: ingredient.name });
  }

  protected retrySave(): void {
    const attempt = this.failed();
    if (attempt) void this.send(attempt);
  }

  /** Sends a change of food; kept → the panel closes; failed → it stays open with "Retry". */
  private async send(attempt: Attempt): Promise<void> {
    if (this.facade.statusChoice() === 'loading') return;
    this.savingCode.set('save' in attempt ? attempt.save.foodCode : null);
    const done = 'save' in attempt ? await this.facade.save(attempt.save) : await this.facade.remove(attempt.remove);
    if (this.pickedIndex() === null) return; // closed meanwhile
    if (done) this.closePicker();
    else this.failed.set(attempt);
  }

  private cancelSearch(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}

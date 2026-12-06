import { Injectable, computed, inject } from '@angular/core';
import { AppError, HttpStatus, LastWins, appError } from '@app/shared-state/core';
import { CompositionRepository } from '../data/composition.repository';
import { ApiErrorCode, Choice } from '../model/composition.model';
import { hasSearchWord, searchText } from '../model/composition.validators';
import { CompositionStore } from '../store/composition.store';
import { CompositionFacade } from './composition.facade';

/** Coordination of the composition domain: reads the recipe, computes, searches, keeps the choices. */
@Injectable()
export class CompositionFacadeImpl extends CompositionFacade {
  private readonly store = inject(CompositionStore);
  private readonly repository = inject(CompositionRepository);
  private readonly reading = new LastWins();
  private readonly computing = new LastWins();
  private readonly searching = new LastWins();

  readonly recipe = this.store.openRecipe;
  readonly statusRecipe = computed(() => this.store.recipe().status);
  readonly errorRecipe = computed(() => this.store.recipe().error);
  readonly composition = this.store.shownComposition;
  readonly statusComposition = computed(() => this.store.composition().status);
  readonly errorComposition = computed(() => this.store.composition().error);
  readonly foods = computed(() => this.store.foods().value);
  readonly statusFoods = computed(() => this.store.foods().status);
  readonly statusChoice = computed(() => this.store.choice().status);

  select(id: number): void {
    const signal = this.reading.next();
    this.computing.cancel();
    this.searching.cancel();
    this.store.startRecipe();
    if (!Number.isSafeInteger(id) || id < 1) {
      this.store.failRecipe(appError(HttpStatus.NotFound, ApiErrorCode.RecipeNotFound));
      return;
    }
    this.repository.read(id, signal).then(
      (recipe) => {
        if (signal.aborted) return;
        this.store.succeedRecipe(recipe);
        this.load();
      },
      (error: AppError) => !signal.aborted && this.store.failRecipe(error),
    );
  }

  load(): void {
    const recipe = this.store.openRecipe();
    // a recipe always has an ingredient (the API requires one); without any there is nothing to send
    if (!recipe || recipe.ingredients.length === 0) return;
    const signal = this.computing.next();
    this.store.startComposition();
    this.repository.compose(recipe.servings, recipe.ingredients, signal).then(
      (composition) => !signal.aborted && this.store.succeedComposition(composition),
      (error: AppError) => !signal.aborted && this.store.failComposition(error),
    );
  }

  search(text: string): void {
    const q = searchText(text);
    const signal = this.searching.next();
    // nothing the API can search (« (T45) », « - », an emoji alone): not sent, the picker asks for a food name
    if (!hasSearchWord(q)) {
      this.store.clearFoods();
      return;
    }
    this.store.startFoods();
    this.repository.searchFoods(q, signal).then(
      (foods) => !signal.aborted && this.store.succeedFoods(foods),
      (error: AppError) => !signal.aborted && this.store.failFoods(error),
    );
  }

  save(choice: Choice): Promise<boolean> {
    return this.send(() => this.repository.choose(choice));
  }

  remove(ingredient: string): Promise<boolean> {
    return this.send(() => this.repository.forget(ingredient));
  }

  reset(): void {
    this.reading.cancel();
    this.computing.cancel();
    this.searching.cancel();
    this.store.reset();
  }

  /** Sends one change of choice at a time; on success the composition is computed again. */
  private async send(request: () => Promise<void>): Promise<boolean> {
    if (this.store.choice().status === 'loading') return false;
    const recipe = this.store.openRecipe();
    this.store.startChoice();
    try {
      await request();
    } catch (error) {
      if (this.store.openRecipe() === recipe) this.store.failChoice(error as AppError);
      return false;
    }
    // the screen was left (or another recipe opened) meanwhile: the choice is kept, nothing to show
    if (this.store.openRecipe() !== recipe) return true;
    this.store.succeedChoice();
    this.load();
    return true;
  }
}

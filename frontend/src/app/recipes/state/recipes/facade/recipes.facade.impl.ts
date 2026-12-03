import { Injectable, computed, inject } from '@angular/core';
import { AppError, HttpStatus, LastWins, appError } from '@app/shared-state/core';
import { RecipesRepository } from '../data/recipes.repository';
import { ApiErrorCode, Recipe, RecipeInput } from '../model/recipes.model';
import { RecipesStore } from '../store/recipes.store';
import { TargetEdit, RecipesFacade } from './recipes.facade';

/** Coordination of the recipes domain: calls the repository, hands the outcome to the store. */
@Injectable()
export class RecipesFacadeImpl extends RecipesFacade {
  private readonly store = inject(RecipesStore);
  private readonly repository = inject(RecipesRepository);
  private readonly requestList = new LastWins();
  private readonly requestRecipe = new LastWins();
  /**
   * Bumped by `select` and `reset` (a screen opening): a save or removal started before it is
   * abandoned — its outcome is not written into the state, and it no longer blocks a new one.
   */
  private generation = 0;
  private saveInProgress: number | null = null;
  private deleteInProgress: number | null = null;

  readonly list = computed(() => this.store.list().value);
  readonly statusList = computed(() => this.store.list().status);
  readonly recipe = this.store.openRecipe;
  readonly statusRecipe = computed(() => this.store.recipe().status);
  readonly errorRecipe = computed(() => this.store.recipe().error);
  readonly statusSave = computed(() => this.store.save().status);
  readonly errorSave = computed(() => this.store.save().error);
  readonly statusDelete = computed(() => this.store.delete().status);
  readonly errorDelete = computed(() => this.store.delete().error);

  load(): void {
    const signal = this.requestList.next();
    this.store.start('list');
    this.repository.list(signal).then(
      (recipes) => !signal.aborted && this.store.succeed('list', recipes),
      (error: AppError) => !signal.aborted && this.store.fail('list', error),
    );
  }

  select(id: number): void {
    this.generation++;
    const signal = this.requestRecipe.next();
    this.store.forgetRecipe();
    this.store.start('recipe');
    if (!Number.isSafeInteger(id) || id < 1) {
      this.store.fail('recipe', appError(HttpStatus.NotFound, ApiErrorCode.RecipeNotFound));
      return;
    }
    this.repository.read(id, signal).then(
      (recipe) => !signal.aborted && this.store.succeed('recipe', recipe),
      (error: AppError) => !signal.aborted && this.store.fail('recipe', error),
    );
  }

  async save(input: RecipeInput, target?: TargetEdit): Promise<Recipe | null> {
    const generation = this.generation;
    if (this.saveInProgress === generation) return null;
    this.saveInProgress = generation;
    this.store.start('save');
    try {
      const recipe = target
        ? await this.repository.edit(target.id, input, target.version)
        : await this.repository.create(input);
      if (generation !== this.generation) return null;
      this.store.succeed('save', recipe);
      this.store.succeed('recipe', recipe);
      return recipe;
    } catch (error) {
      if (generation !== this.generation) return null;
      this.store.fail('save', error as AppError);
      return null;
    } finally {
      if (this.saveInProgress === generation) this.saveInProgress = null;
    }
  }

  async remove(id: number): Promise<boolean> {
    const generation = this.generation;
    if (this.deleteInProgress === generation) return false;
    this.deleteInProgress = generation;
    this.store.start('delete');
    try {
      await this.repository.delete(id);
    } catch (error) {
      if ((error as AppError).status !== HttpStatus.NotFound) {
        if (generation === this.generation) this.store.fail('delete', error as AppError);
        return false;
      }
      // 404: someone removed it already — the outcome the person asked for.
    } finally {
      if (this.deleteInProgress === generation) this.deleteInProgress = null;
    }
    this.store.removeFromList(id);
    if (generation !== this.generation) return false;
    this.store.succeed('delete', null);
    return true;
  }

  reset(): void {
    this.generation++;
    this.requestList.cancel();
    this.requestRecipe.cancel();
    this.store.reset();
  }
}

import { Signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { Recipe, RecipeSummary, RecipeInput } from '../model/recipes.model';

/** What a change needs to name: the recipe and the version that was read (optimistic lock). */
export interface TargetEdit {
  readonly id: number;
  readonly version: number;
}

/**
 * Public contract of the recipes domain: read-only signals and intentions. Screens inject this
 * abstract class (it is also the injection token), never the store nor the repository.
 */
export abstract class RecipesFacade {
  /** The recipes, in the API's order. */
  abstract readonly list: Signal<readonly RecipeSummary[]>;
  abstract readonly statusList: Signal<Status>;
  /** The recipe opened by `select`, or null. */
  abstract readonly recipe: Signal<Recipe | null>;
  abstract readonly statusRecipe: Signal<Status>;
  abstract readonly errorRecipe: Signal<AppError | null>;
  abstract readonly statusSave: Signal<Status>;
  abstract readonly errorSave: Signal<AppError | null>;
  abstract readonly statusDelete: Signal<Status>;
  abstract readonly errorDelete: Signal<AppError | null>;

  /** Loads the list (a new call replaces the one in flight). */
  abstract load(): void;
  /** Opens a recipe by id; an id that is not a whole number is reported as not found (404). */
  abstract select(id: number): void;
  /**
   * Creates the recipe, or changes it when `target` is given. Resolves with the recipe saved, or
   * null when it failed (see `errorSave`), a save of the same screen was already running
   * (no double send), or a screen opened since (`select`, `reset`) abandoned it.
   */
  abstract save(input: RecipeInput, target?: TargetEdit): Promise<Recipe | null>;
  /**
   * Removes a recipe. Resolves true when it is gone (a 404 counts as gone), false when it failed
   * (see `errorDelete`) or a removal was already running.
   */
  abstract remove(id: number): Promise<boolean>;
  /**
   * Forgets everything (back to the initial state). A save or removal still running is abandoned:
   * its outcome is ignored and it no longer blocks a new one. A new form calls it when it opens.
   */
  abstract reset(): void;
}

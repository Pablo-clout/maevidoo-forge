import { Signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { Choice, Composition, Food, NutritionRecipe } from '../model/composition.model';

/**
 * Public contract of the composition domain (the nutrition screen of a recipe): read-only signals and
 * intentions. Screens inject this abstract class (it is also the injection token), never the store
 * nor the repository.
 */
export abstract class CompositionFacade {
  /** The recipe opened by `select`, or null. */
  abstract readonly recipe: Signal<NutritionRecipe | null>;
  abstract readonly statusRecipe: Signal<Status>;
  abstract readonly errorRecipe: Signal<AppError | null>;
  /** The last composition computed for the recipe (kept on screen while a new one is computed or failed). */
  abstract readonly composition: Signal<Composition | null>;
  abstract readonly statusComposition: Signal<Status>;
  abstract readonly errorComposition: Signal<AppError | null>;
  /** The foods found by the last search (first page). */
  abstract readonly foods: Signal<readonly Food[]>;
  abstract readonly statusFoods: Signal<Status>;
  /** The food choice being sent (`save` or `remove`). */
  abstract readonly statusChoice: Signal<Status>;

  /**
   * Opens the nutrition screen of a recipe: reads it (a new call replaces the one in flight; an id
   * that is not a whole number is reported as not found, 404), then computes its composition — unless
   * it has no ingredient, when nothing is computed.
   */
  abstract select(id: number): void;
  /** Computes the composition of the recipe opened again (after a failure, or a new choice). */
  abstract load(): void;
  /**
   * Searches the foods whose name holds the words of `text` (latest search wins); a text with no word the API
   * can search (blank, « (T45) », « - », an emoji alone) is not sent and clears them.
   */
  abstract search(text: string): void;
  /**
   * Keeps `choice` as the food of that ingredient name, for every recipe, then computes the
   * composition again. Resolves true once kept, false when it failed (nothing changed).
   */
  abstract save(choice: Choice): Promise<boolean>;
  /**
   * Forgets the food chosen for that ingredient name (back to the automatic match), then computes the
   * composition again. Resolves true once forgotten, false when it failed.
   */
  abstract remove(ingredient: string): Promise<boolean>;
  /** Leaves the screen: forgets the recipe, its composition and the foods, abandons the reads in flight. */
  abstract reset(): void;
}

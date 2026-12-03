import { Signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { CookingRecipe, ScreenWake } from '../model/cooking.model';

/**
 * Public contract of the cooking domain (the kitchen mode): read-only signals and intentions.
 * Screens inject this abstract class (it is also the injection token), never the store, the
 * repository nor the screen wake lock.
 */
export abstract class CookingFacade {
  /** The recipe opened by `select`, or null. */
  abstract readonly recipe: Signal<CookingRecipe | null>;
  abstract readonly statusRecipe: Signal<Status>;
  abstract readonly errorRecipe: Signal<AppError | null>;
  /** Whether the screen is kept on; `unavailable` when the device cannot or will not. */
  abstract readonly screenWake: Signal<ScreenWake>;

  /**
   * Opens the kitchen mode of a recipe: reads it (a new call replaces the one in flight; an id that
   * is not a whole number is reported as not found, 404) and, once it is loaded, keeps the screen on
   * until `reset` or the next `select`.
   */
  abstract select(id: number): void;
  /** Leaves the kitchen mode: forgets the recipe, abandons a read in flight, lets the screen sleep. */
  abstract reset(): void;
}

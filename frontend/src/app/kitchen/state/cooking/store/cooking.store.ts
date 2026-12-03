import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { AppError, Resource, failed, isLoading, resource, succeeded } from '@app/shared-state/core';
import { CookingRecipe, ScreenWake } from '../model/cooking.model';

/** The recipe being cooked (one status), and whether the screen is kept on. */
export interface CookingState {
  recipe: Resource<CookingRecipe | null>;
  screenWake: ScreenWake;
}

const initial: CookingState = {
  recipe: resource<CookingRecipe | null>(null),
  screenWake: ScreenWake.Off,
};

/** Reactive state of the cooking domain — the only file that knows the state library. */
export const CookingStore = signalStore(
  withState(initial),
  withComputed((store) => ({
    /** The recipe being cooked, once loaded. */
    openRecipe: computed(() => store.recipe().value),
  })),
  withMethods((store) => ({
    /** Forgets the recipe shown and marks it as loading. */
    start(): void {
      patchState(store, { recipe: isLoading(initial.recipe) });
    },
    succeed(recipe: CookingRecipe): void {
      patchState(store, { recipe: succeeded<CookingRecipe | null>(recipe) });
    },
    fail(error: AppError): void {
      patchState(store, (state) => ({ recipe: failed(state.recipe, error) }));
    },
    setScreenWake(screenWake: ScreenWake): void {
      patchState(store, { screenWake });
    },
    reset(): void {
      patchState(store, initial);
    },
  })),
);

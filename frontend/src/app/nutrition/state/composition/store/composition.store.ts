import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { AppError, Resource, failed, isLoading, resource, succeeded } from '@app/shared-state/core';
import { Composition, Food, NutritionRecipe } from '../model/composition.model';

/**
 * The recipe opened, its composition, the foods found by the last search, and the last choice sent
 * (save or remove) — one status each.
 */
export interface CompositionState {
  recipe: Resource<NutritionRecipe | null>;
  composition: Resource<Composition | null>;
  foods: Resource<readonly Food[]>;
  choice: Resource<null>;
}

const initial: CompositionState = {
  recipe: resource<NutritionRecipe | null>(null),
  composition: resource<Composition | null>(null),
  foods: resource<readonly Food[]>([]),
  choice: resource<null>(null),
};

/** Reactive state of the composition domain — the only file that knows the state library. */
export const CompositionStore = signalStore(
  withState(initial),
  withComputed((store) => ({
    openRecipe: computed(() => store.recipe().value),
    shownComposition: computed(() => store.composition().value),
  })),
  withMethods((store) => ({
    /** Forgets everything shown and marks the recipe as loading (another recipe never shows the previous one). */
    startRecipe(): void {
      patchState(store, { ...initial, recipe: isLoading(initial.recipe) });
    },
    succeedRecipe(recipe: NutritionRecipe): void {
      patchState(store, { recipe: succeeded<NutritionRecipe | null>(recipe) });
    },
    failRecipe(error: AppError): void {
      patchState(store, (state) => ({ recipe: failed(state.recipe, error) }));
    },
    /** Computing: the values shown stay on screen until the new ones arrive. */
    startComposition(): void {
      patchState(store, (state) => ({ composition: isLoading(state.composition) }));
    },
    succeedComposition(composition: Composition): void {
      patchState(store, { composition: succeeded<Composition | null>(composition) });
    },
    failComposition(error: AppError): void {
      patchState(store, (state) => ({ composition: failed(state.composition, error) }));
    },
    startFoods(): void {
      patchState(store, (state) => ({ foods: isLoading(state.foods) }));
    },
    succeedFoods(foods: readonly Food[]): void {
      patchState(store, { foods: succeeded(foods) });
    },
    failFoods(error: AppError): void {
      patchState(store, (state) => ({ foods: failed(state.foods, error) }));
    },
    /** No search: no foods, nothing pending, no error. */
    clearFoods(): void {
      patchState(store, { foods: initial.foods });
    },
    startChoice(): void {
      patchState(store, { choice: isLoading(initial.choice) });
    },
    succeedChoice(): void {
      patchState(store, { choice: succeeded(null) });
    },
    failChoice(error: AppError): void {
      patchState(store, (state) => ({ choice: failed(state.choice, error) }));
    },
    /** Forgets the status of the last choice (a picker opened anew starts clean). */
    clearChoice(): void {
      patchState(store, { choice: initial.choice });
    },
    reset(): void {
      patchState(store, initial);
    },
  })),
);

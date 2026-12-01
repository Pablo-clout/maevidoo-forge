import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { AppError, Resource, failed, isLoading, resource, succeeded } from '@app/shared-state/core';
import { Recipe, RecipeSummary } from '../model/recipes.model';

/** One status per resource: the list, the recipe opened, the last save, the last removal. */
export interface RecipesState {
  list: Resource<readonly RecipeSummary[]>;
  recipe: Resource<Recipe | null>;
  save: Resource<Recipe | null>;
  delete: Resource<null>;
}

type Key = keyof RecipesState;

const initial: RecipesState = {
  list: resource<readonly RecipeSummary[]>([]),
  recipe: resource<Recipe | null>(null),
  save: resource<Recipe | null>(null),
  delete: resource<null>(null),
};

/** Reactive state of the recipes domain — the only file that knows the state library. */
export const RecipesStore = signalStore(
  withState(initial),
  withComputed((store) => ({
    /** The recipe opened, once loaded. */
    recipeOuverte: computed(() => store.recipe().value),
  })),
  withMethods((store) => ({
    /** Marks a resource as loading (keeps its last value). */
    start<K extends Key>(key: K): void {
      patchState(store, (state) => ({ [key]: isLoading(state[key] as Resource<unknown>) }) as Partial<RecipesState>);
    },
    /** Marks a resource as loaded with this value. */
    succeed<K extends Key>(key: K, value: RecipesState[K]['value']): void {
      patchState(store, { [key]: succeeded(value) } as Partial<RecipesState>);
    },
    /** Marks a resource as failed (keeps its last value). */
    fail<K extends Key>(key: K, error: AppError): void {
      patchState(store, (state) => ({ [key]: failed(state[key] as Resource<unknown>, error) }) as Partial<RecipesState>);
    },
    /** Forgets the recipe opened and the outcome of the last save and removal. */
    forgetRecipe(): void {
      patchState(store, { recipe: initial.recipe, save: initial.save, delete: initial.delete });
    },
    /** Removes a recipe from the list without reloading it. */
    removeDeLaList(id: number): void {
      patchState(store, (state) => ({ list: { ...state.list, value: state.list.value.filter((r) => r.id !== id) } }));
    },
    reset(): void {
      patchState(store, initial);
    },
  })),
);

import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { AppError, Resource, failed, isLoading, resource, succeeded } from '@app/shared-state/core';
import { NO_FILTER, PhotoChange, PhotoRef, ReadingReader, Recipe, RecipeFilter, RecipePage, RecipeSummary, TagSummary } from '../model/recipes.model';

/** The pages of the list loaded so far, and the number of the next one (null when none is left). */
export interface RecipeListing {
  readonly items: readonly RecipeSummary[];
  readonly nextPage: number | null;
}

/**
 * One status per resource: the list (its first page), the next page asked for, the tags in use, the
 * recipe opened, the last save, the last removal, the last change of the opened recipe's photos (its
 * value: which change it was), the last reading of a photo (`reading`: its outcome is handed to the
 * screen; its value is who read — kept when it failed, so that Claude can be offered after Ollama — or
 * null once the offer is declined). `filter` is what the list shown was asked with.
 */
export interface RecipesState {
  filter: RecipeFilter;
  list: Resource<RecipeListing>;
  tags: Resource<readonly TagSummary[]>;
  more: Resource<null>;
  recipe: Resource<Recipe | null>;
  save: Resource<Recipe | null>;
  delete: Resource<null>;
  photo: Resource<PhotoChange | null>;
  reading: Resource<ReadingReader | null>;
}

type Key = keyof RecipesState;

const initial: RecipesState = {
  filter: NO_FILTER,
  list: resource<RecipeListing>({ items: [], nextPage: null }),
  tags: resource<readonly TagSummary[]>([]),
  more: resource<null>(null),
  recipe: resource<Recipe | null>(null),
  save: resource<Recipe | null>(null),
  delete: resource<null>(null),
  photo: resource<PhotoChange | null>(null),
  reading: resource<ReadingReader | null>(null),
};

function listing(shown: readonly RecipeSummary[], page: RecipePage): RecipeListing {
  const ids = new Set(shown.map((r) => r.id));
  return {
    items: [...shown, ...page.items.filter((r) => !ids.has(r.id))],
    nextPage: page.hasMore ? page.page + 1 : null,
  };
}

/** Reactive state of the recipes domain — the only file that knows the state library. */
export const RecipesStore = signalStore(
  withState(initial),
  withComputed((store) => ({
    /** The recipes of the pages loaded, in the API's order. */
    listItems: computed(() => store.list().value.items),
    /** Whether a page of the list is left to load. */
    hasMore: computed(() => store.list().value.nextPage !== null),
    /** The tags suggested for the text last typed in a tag field. */
    tagItems: computed(() => store.tags().value),
    /** The recipe opened, once loaded. */
    openRecipe: computed(() => store.recipe().value),
  })),
  withMethods((store) => ({
    /** The list is now asked with this filter. */
    setFilter(filter: RecipeFilter): void {
      patchState(store, { filter });
    },
    /** Marks a resource as loading (keeps its last value). */
    start<K extends Exclude<Key, 'filter'>>(key: K): void {
      patchState(store, (state) => ({ [key]: isLoading(state[key] as Resource<unknown>) }) as Partial<RecipesState>);
    },
    /** Marks a resource as loaded with this value. */
    succeed<K extends Exclude<Key, 'filter'>>(key: K, value: RecipesState[K]['value']): void {
      patchState(store, { [key]: succeeded(value) } as Partial<RecipesState>);
    },
    /** Marks a resource as failed (keeps its last value). */
    fail<K extends Exclude<Key, 'filter'>>(key: K, error: AppError): void {
      patchState(store, (state) => ({ [key]: failed(state[key] as Resource<unknown>, error) }) as Partial<RecipesState>);
    },
    /** The first page replaces the list (and forgets a next page that failed). */
    firstPage(page: RecipePage): void {
      patchState(store, { list: succeeded(listing([], page)), more: initial.more });
    },
    /** A next page is added at the end; a recipe already shown (the list moved meanwhile) is not repeated. */
    nextPage(page: RecipePage): void {
      patchState(store, (state) => ({ list: succeeded(listing(state.list.value.items, page)), more: succeeded(null) }));
    },
    /** Forgets the recipe opened and the outcome of the last save, removal and photo change. */
    forgetRecipe(): void {
      patchState(store, { recipe: initial.recipe, save: initial.save, delete: initial.delete, photo: initial.photo });
    },
    /** A change of the photos starts (the one before is forgotten, its failure too). */
    startPhoto(change: PhotoChange): void {
      patchState(store, { photo: isLoading(resource<PhotoChange | null>(change)) });
    },
    /**
     * The photos of a recipe are now these (cover first): on the recipe opened when it is that one,
     * and as the cover of its line in the list.
     */
    setPhotos(recipeId: number, photos: readonly PhotoRef[]): void {
      patchState(store, (state) => {
        const opened = state.recipe.value;
        const coverPhotoId = photos[0]?.id ?? null;
        return {
          recipe: opened?.id === recipeId ? { ...state.recipe, value: { ...opened, photos: [...photos] } } : state.recipe,
          list: {
            ...state.list,
            value: { ...state.list.value, items: state.list.value.items.map((r) => (r.id === recipeId ? { ...r, coverPhotoId } : r)) },
          },
        };
      });
    },
    /** A reading of a photo by `reader` starts (the one before is forgotten, its failure too). */
    startReading(reader: ReadingReader): void {
      patchState(store, { reading: isLoading(resource<ReadingReader | null>(reader)) });
    },
    /** The offer to read again with another reader is declined: the failure stays, the reader is forgotten. */
    forgetReader(): void {
      patchState(store, (state) => ({ reading: { ...state.reading, value: null } }));
    },
    /** Forgets the last reading of a photo (cancelled): back to idle, no failure shown. */
    forgetReading(): void {
      patchState(store, { reading: initial.reading });
    },
    /** Removes a recipe from the list without reloading it. */
    removeFromList(id: number): void {
      patchState(store, (state) => ({
        list: { ...state.list, value: { ...state.list.value, items: state.list.value.items.filter((r) => r.id !== id) } },
      }));
    },
    reset(): void {
      patchState(store, initial);
    },
  })),
);

import { signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { ListPage, TargetEdit, RecipesFacade } from '../facade/recipes.facade';
import { NO_FILTER, PhotoChange, PhotoFailure, Recipe, RecipeFilter, RecipeSummary, RecipeInput, TagSummary } from '../model/recipes.model';

/** Initial state of the mock facade; every field optional. */
export interface RecipesMockState {
  list: readonly RecipeSummary[];
  statusList: Status;
  hasMore: boolean;
  statusMore: Status;
  filter: RecipeFilter;
  tagSuggestions: readonly TagSummary[];
  recipe: Recipe | null;
  statusRecipe: Status;
  errorRecipe: AppError | null;
  statusSave: Status;
  errorSave: AppError | null;
  statusDelete: Status;
  errorDelete: AppError | null;
  statusPhoto: Status;
  photoChange: PhotoChange | null;
  failurePhoto: PhotoFailure | null;
}

/**
 * Deterministic mock of RecipesFacade for container specs: plain writable signals (set them to put
 * the screen in a state) and intentions that record their calls. `save`, `remove` and the photo
 * intentions resolve with what `responseSave` / `responseRemove` / `responsePhoto` hold.
 */
export class RecipesFacadeMock extends RecipesFacade {
  readonly list;
  readonly statusList;
  readonly hasMore;
  readonly statusMore;
  readonly filter;
  readonly tagSuggestions;
  readonly recipe;
  readonly statusRecipe;
  readonly errorRecipe;
  readonly statusSave;
  readonly errorSave;
  readonly statusDelete;
  readonly errorDelete;
  readonly statusPhoto;
  readonly photoChange;
  readonly failurePhoto;

  readonly calls: { intent: string; args: unknown[] }[] = [];
  responseSave: () => Promise<Recipe | null> = async () => null;
  responseRemove: () => Promise<boolean> = async () => true;
  /** Answer of `savePhoto`, `selectCover` and `removePhoto`, told which intent was called. */
  responsePhoto: (intent: string, arg: unknown) => Promise<boolean> = async () => true;

  constructor(state: Partial<RecipesMockState> = {}) {
    super();
    this.list = signal<readonly RecipeSummary[]>(state.list ?? []);
    this.statusList = signal<Status>(state.statusList ?? 'idle');
    this.hasMore = signal<boolean>(state.hasMore ?? false);
    this.statusMore = signal<Status>(state.statusMore ?? 'idle');
    this.filter = signal<RecipeFilter>(state.filter ?? NO_FILTER);
    this.tagSuggestions = signal<readonly TagSummary[]>(state.tagSuggestions ?? []);
    this.recipe = signal<Recipe | null>(state.recipe ?? null);
    this.statusRecipe = signal<Status>(state.statusRecipe ?? 'idle');
    this.errorRecipe = signal<AppError | null>(state.errorRecipe ?? null);
    this.statusSave = signal<Status>(state.statusSave ?? 'idle');
    this.errorSave = signal<AppError | null>(state.errorSave ?? null);
    this.statusDelete = signal<Status>(state.statusDelete ?? 'idle');
    this.errorDelete = signal<AppError | null>(state.errorDelete ?? null);
    this.statusPhoto = signal<Status>(state.statusPhoto ?? 'idle');
    this.photoChange = signal<PhotoChange | null>(state.photoChange ?? null);
    this.failurePhoto = signal<PhotoFailure | null>(state.failurePhoto ?? null);
  }

  /** The calls made to one intent, in order. */
  callsOf(intent: string): unknown[][] {
    return this.calls.filter((a) => a.intent === intent).map((a) => a.args);
  }

  load(page?: ListPage, filter?: RecipeFilter): void {
    this.calls.push({ intent: 'load', args: filter ? [page, filter] : page ? [page] : [] });
  }

  suggestTags(text: string): void {
    this.calls.push({ intent: 'suggestTags', args: [text] });
  }

  select(id: number): void {
    this.calls.push({ intent: 'select', args: [id] });
  }

  save(input: RecipeInput, target?: TargetEdit): Promise<Recipe | null> {
    this.calls.push({ intent: 'save', args: target ? [input, target] : [input] });
    return this.responseSave();
  }

  remove(id: number): Promise<boolean> {
    this.calls.push({ intent: 'remove', args: [id] });
    return this.responseRemove();
  }

  savePhoto(file: Blob): Promise<boolean> {
    this.calls.push({ intent: 'savePhoto', args: [file] });
    return this.responsePhoto('savePhoto', file);
  }

  selectCover(photoId: number): Promise<boolean> {
    this.calls.push({ intent: 'selectCover', args: [photoId] });
    return this.responsePhoto('selectCover', photoId);
  }

  removePhoto(photoId: number): Promise<boolean> {
    this.calls.push({ intent: 'removePhoto', args: [photoId] });
    return this.responsePhoto('removePhoto', photoId);
  }

  reset(): void {
    this.calls.push({ intent: 'reset', args: [] });
  }
}

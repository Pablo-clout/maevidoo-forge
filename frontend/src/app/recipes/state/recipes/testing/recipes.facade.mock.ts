import { signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { ListPage, TargetEdit, RecipesFacade } from '../facade/recipes.facade';
import { NO_FILTER, Recipe, RecipeFilter, RecipeSummary, RecipeInput, TagSummary } from '../model/recipes.model';

/** Initial state of the mock facade; every field optional. */
export interface RecipesMockState {
  list: readonly RecipeSummary[];
  statusList: Status;
  hasMore: boolean;
  statusMore: Status;
  filter: RecipeFilter;
  tags: readonly TagSummary[];
  statusTags: Status;
  recipe: Recipe | null;
  statusRecipe: Status;
  errorRecipe: AppError | null;
  statusSave: Status;
  errorSave: AppError | null;
  statusDelete: Status;
  errorDelete: AppError | null;
}

/**
 * Deterministic mock of RecipesFacade for container specs: plain writable signals (set them to put
 * the screen in a state) and intentions that record their calls. `save` and `remove` resolve with
 * what `responseSave` / `responseRemove` hold.
 */
export class RecipesFacadeMock extends RecipesFacade {
  readonly list;
  readonly statusList;
  readonly hasMore;
  readonly statusMore;
  readonly filter;
  readonly tags;
  readonly statusTags;
  readonly recipe;
  readonly statusRecipe;
  readonly errorRecipe;
  readonly statusSave;
  readonly errorSave;
  readonly statusDelete;
  readonly errorDelete;

  readonly calls: { intent: string; args: unknown[] }[] = [];
  responseSave: () => Promise<Recipe | null> = async () => null;
  responseRemove: () => Promise<boolean> = async () => true;

  constructor(state: Partial<RecipesMockState> = {}) {
    super();
    this.list = signal<readonly RecipeSummary[]>(state.list ?? []);
    this.statusList = signal<Status>(state.statusList ?? 'idle');
    this.hasMore = signal<boolean>(state.hasMore ?? false);
    this.statusMore = signal<Status>(state.statusMore ?? 'idle');
    this.filter = signal<RecipeFilter>(state.filter ?? NO_FILTER);
    this.tags = signal<readonly TagSummary[]>(state.tags ?? []);
    this.statusTags = signal<Status>(state.statusTags ?? 'idle');
    this.recipe = signal<Recipe | null>(state.recipe ?? null);
    this.statusRecipe = signal<Status>(state.statusRecipe ?? 'idle');
    this.errorRecipe = signal<AppError | null>(state.errorRecipe ?? null);
    this.statusSave = signal<Status>(state.statusSave ?? 'idle');
    this.errorSave = signal<AppError | null>(state.errorSave ?? null);
    this.statusDelete = signal<Status>(state.statusDelete ?? 'idle');
    this.errorDelete = signal<AppError | null>(state.errorDelete ?? null);
  }

  /** The calls made to one intent, in order. */
  callsOf(intent: string): unknown[][] {
    return this.calls.filter((a) => a.intent === intent).map((a) => a.args);
  }

  load(page?: ListPage, filter?: RecipeFilter): void {
    this.calls.push({ intent: 'load', args: filter ? [page, filter] : page ? [page] : [] });
  }

  loadTags(): void {
    this.calls.push({ intent: 'loadTags', args: [] });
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

  reset(): void {
    this.calls.push({ intent: 'reset', args: [] });
  }
}

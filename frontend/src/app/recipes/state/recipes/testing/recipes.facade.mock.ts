import { signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { TargetEdit, RecipesFacade } from '../facade/recipes.facade';
import { Recipe, RecipeSummary, RecipeInput } from '../model/recipes.model';

/** Initial state of the mock facade; every field optional. */
export interface RecipesMockState {
  list: readonly RecipeSummary[];
  statusList: Status;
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
  readonly recipe;
  readonly statusRecipe;
  readonly errorRecipe;
  readonly statusSave;
  readonly errorSave;
  readonly statusDelete;
  readonly errorDelete;

  readonly appels: { intent: string; args: unknown[] }[] = [];
  responseSave: () => Promise<Recipe | null> = async () => null;
  responseRemove: () => Promise<boolean> = async () => true;

  constructor(state: Partial<RecipesMockState> = {}) {
    super();
    this.list = signal<readonly RecipeSummary[]>(state.list ?? []);
    this.statusList = signal<Status>(state.statusList ?? 'idle');
    this.recipe = signal<Recipe | null>(state.recipe ?? null);
    this.statusRecipe = signal<Status>(state.statusRecipe ?? 'idle');
    this.errorRecipe = signal<AppError | null>(state.errorRecipe ?? null);
    this.statusSave = signal<Status>(state.statusSave ?? 'idle');
    this.errorSave = signal<AppError | null>(state.errorSave ?? null);
    this.statusDelete = signal<Status>(state.statusDelete ?? 'idle');
    this.errorDelete = signal<AppError | null>(state.errorDelete ?? null);
  }

  /** The calls made to one intent, in order. */
  appelsDe(intent: string): unknown[][] {
    return this.appels.filter((a) => a.intent === intent).map((a) => a.args);
  }

  load(): void {
    this.appels.push({ intent: 'load', args: [] });
  }

  select(id: number): void {
    this.appels.push({ intent: 'select', args: [id] });
  }

  save(input: RecipeInput, target?: TargetEdit): Promise<Recipe | null> {
    this.appels.push({ intent: 'save', args: target ? [input, target] : [input] });
    return this.responseSave();
  }

  remove(id: number): Promise<boolean> {
    this.appels.push({ intent: 'remove', args: [id] });
    return this.responseRemove();
  }

  reset(): void {
    this.appels.push({ intent: 'reset', args: [] });
  }
}

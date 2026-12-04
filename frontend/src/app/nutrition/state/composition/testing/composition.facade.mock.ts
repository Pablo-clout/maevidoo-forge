import { signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { CompositionFacade } from '../facade/composition.facade';
import { Choice, Composition, Food, NutritionRecipe } from '../model/composition.model';

/** Initial state of the mock facade; every field optional. */
export interface CompositionMockState {
  recipe: NutritionRecipe | null;
  statusRecipe: Status;
  errorRecipe: AppError | null;
  composition: Composition | null;
  statusComposition: Status;
  errorComposition: AppError | null;
  foods: readonly Food[];
  statusFoods: Status;
  statusChoice: Status;
  /** What `save` and `remove` resolve to (true by default). */
  choiceSucceeds: boolean;
}

/**
 * Deterministic mock of CompositionFacade for container specs: plain writable signals (set them to put
 * the screen in a state) and intentions that record their calls.
 */
export class CompositionFacadeMock extends CompositionFacade {
  readonly recipe;
  readonly statusRecipe;
  readonly errorRecipe;
  readonly composition;
  readonly statusComposition;
  readonly errorComposition;
  readonly foods;
  readonly statusFoods;
  readonly statusChoice;
  choiceSucceeds: boolean;

  readonly calls: { intent: string; args: unknown[] }[] = [];

  constructor(state: Partial<CompositionMockState> = {}) {
    super();
    this.recipe = signal<NutritionRecipe | null>(state.recipe ?? null);
    this.statusRecipe = signal<Status>(state.statusRecipe ?? 'idle');
    this.errorRecipe = signal<AppError | null>(state.errorRecipe ?? null);
    this.composition = signal<Composition | null>(state.composition ?? null);
    this.statusComposition = signal<Status>(state.statusComposition ?? 'idle');
    this.errorComposition = signal<AppError | null>(state.errorComposition ?? null);
    this.foods = signal<readonly Food[]>(state.foods ?? []);
    this.statusFoods = signal<Status>(state.statusFoods ?? 'idle');
    this.statusChoice = signal<Status>(state.statusChoice ?? 'idle');
    this.choiceSucceeds = state.choiceSucceeds ?? true;
  }

  /** The calls made to one intent, in order. */
  callsOf(intent: string): unknown[][] {
    return this.calls.filter((a) => a.intent === intent).map((a) => a.args);
  }

  select(id: number): void {
    this.calls.push({ intent: 'select', args: [id] });
  }

  load(): void {
    this.calls.push({ intent: 'load', args: [] });
  }

  search(text: string): void {
    this.calls.push({ intent: 'search', args: [text] });
  }

  save(choice: Choice): Promise<boolean> {
    this.calls.push({ intent: 'save', args: [choice] });
    return Promise.resolve(this.choiceSucceeds);
  }

  remove(ingredient: string): Promise<boolean> {
    this.calls.push({ intent: 'remove', args: [ingredient] });
    return Promise.resolve(this.choiceSucceeds);
  }

  reset(): void {
    this.calls.push({ intent: 'reset', args: [] });
  }
}

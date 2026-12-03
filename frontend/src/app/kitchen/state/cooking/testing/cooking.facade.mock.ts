import { signal } from '@angular/core';
import { AppError, Status } from '@app/shared-state/core';
import { CookingFacade } from '../facade/cooking.facade';
import { CookingRecipe, ScreenWake } from '../model/cooking.model';

/** Initial state of the mock facade; every field optional. */
export interface CookingMockState {
  recipe: CookingRecipe | null;
  statusRecipe: Status;
  errorRecipe: AppError | null;
  screenWake: ScreenWake;
}

/**
 * Deterministic mock of CookingFacade for container specs: plain writable signals (set them to put
 * the screen in a state) and intentions that record their calls.
 */
export class CookingFacadeMock extends CookingFacade {
  readonly recipe;
  readonly statusRecipe;
  readonly errorRecipe;
  readonly screenWake;

  readonly calls: { intent: string; args: unknown[] }[] = [];

  constructor(state: Partial<CookingMockState> = {}) {
    super();
    this.recipe = signal<CookingRecipe | null>(state.recipe ?? null);
    this.statusRecipe = signal<Status>(state.statusRecipe ?? 'idle');
    this.errorRecipe = signal<AppError | null>(state.errorRecipe ?? null);
    this.screenWake = signal<ScreenWake>(state.screenWake ?? ScreenWake.Off);
  }

  /** The calls made to one intent, in order. */
  callsOf(intent: string): unknown[][] {
    return this.calls.filter((a) => a.intent === intent).map((a) => a.args);
  }

  select(id: number): void {
    this.calls.push({ intent: 'select', args: [id] });
  }

  reset(): void {
    this.calls.push({ intent: 'reset', args: [] });
  }
}

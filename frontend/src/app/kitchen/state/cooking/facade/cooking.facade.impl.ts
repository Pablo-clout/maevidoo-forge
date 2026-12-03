import { Injectable, computed, inject } from '@angular/core';
import { AppError, HttpStatus, LastWins, appError } from '@app/shared-state/core';
import { CookingRepository } from '../data/cooking.repository';
import { ScreenWakeLock } from '../data/screen-wake';
import { ApiErrorCode } from '../model/cooking.model';
import { CookingStore } from '../store/cooking.store';
import { CookingFacade } from './cooking.facade';

/** Coordination of the cooking domain: reads the recipe, keeps the screen on, hands both to the store. */
@Injectable()
export class CookingFacadeImpl extends CookingFacade {
  private readonly store = inject(CookingStore);
  private readonly repository = inject(CookingRepository);
  private readonly screen = inject(ScreenWakeLock);
  private readonly request = new LastWins();

  readonly recipe = this.store.openRecipe;
  readonly statusRecipe = computed(() => this.store.recipe().status);
  readonly errorRecipe = computed(() => this.store.recipe().error);
  readonly screenWake = this.store.screenWake;

  select(id: number): void {
    const signal = this.request.next();
    this.store.start();
    // the screen is kept on only over a recipe being cooked, never over a loading or error screen
    this.screen.release();
    if (!Number.isSafeInteger(id) || id < 1) {
      this.store.fail(appError(HttpStatus.NotFound, ApiErrorCode.RecipeNotFound));
      return;
    }
    this.repository.read(id, signal).then(
      (recipe) => {
        if (signal.aborted) return;
        this.store.succeed(recipe);
        this.screen.hold((state) => this.store.setScreenWake(state));
      },
      (error: AppError) => !signal.aborted && this.store.fail(error),
    );
  }

  reset(): void {
    this.request.cancel();
    this.screen.release();
    this.store.reset();
  }
}

import { CanDeactivateFn } from '@angular/router';

/** A screen holding a form the person may leave with changes not saved. */
export interface ScreenAvecInput {
  /** Whether leaving now would lose what was typed. */
  hasChanges(): boolean;
  /** Asks "Leave without saving?" and resolves true when the person chooses to leave. */
  confirmExit(): Promise<boolean>;
}

/** Leaving a form with changes (link, back button, Cancel) asks first; nothing typed is lost. */
export const inputGuard: CanDeactivateFn<ScreenAvecInput> = (screen) =>
  !screen.hasChanges() || screen.confirmExit();

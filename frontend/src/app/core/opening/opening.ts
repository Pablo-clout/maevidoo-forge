import { Injector, afterNextRender, effect, inject } from '@angular/core';
import { AppError, HttpStatus, Status } from '@app/shared-state/core';
import { FocusArrival } from '../navigation/focus-arrival';

/** How opening a recipe's screen went, while the recipe is not there to show. */
export const Opening = {
  Loading: 'loading',
  Missing: 'missing',
  Error: 'error',
} as const;
export type Opening = (typeof Opening)[keyof typeof Opening];

/** A recipe id read from the address (`/cook/:id`, `/nutrition/:id`) as a number; anything else is NaN (shown as not found). */
export function idFrom(raw: string | undefined): number {
  return raw && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}

/**
 * The opening state of a screen that shows one recipe, from its facade's request: null once the
 * recipe is there to show; missing on a 404 (or an id that is not a number); error on any other failure;
 * loading otherwise.
 */
export function openingOf(status: Status, recipe: unknown, error: AppError | null): Opening | null {
  if (status === 'success' && recipe) return null;
  if (status !== 'error') return Opening.Loading;
  return error?.status === HttpStatus.NotFound ? Opening.Missing : Opening.Error;
}

/** What `focusOnArrival` gives back: `again()` arms it for the next arrival. */
export interface ArrivalFocus {
  /** The next opening (another recipe in the address, "Retry") puts the focus on its heading again. */
  again(): void;
}

/**
 * On arrival on a recipe's screen, puts the focus on the heading of what is shown once it stopped
 * loading — the recipe, or the state that replaced it — so a screen reader reads where the person is.
 * Once per opening: call `again()` when the screen opens another recipe or retries. For screens whose
 * route is marked `FOCUS_BY_SCREEN`. Call in an injection context (a component's constructor).
 */
export function focusOnArrival(opening: () => Opening | null): ArrivalFocus {
  const focus = inject(FocusArrival);
  const injector = inject(Injector);
  let arrived = false;
  // effect: the focus follows the opening state, which only the facade's signals tell
  effect(() => {
    if (opening() !== Opening.Loading && !arrived) {
      arrived = true;
      afterNextRender(() => focus.focusTitle(), { injector });
    }
  });
  return {
    again: () => {
      arrived = false;
    },
  };
}

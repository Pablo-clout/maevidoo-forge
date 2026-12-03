import { Provider } from '@angular/core';
import { CookingRepository } from './data/cooking.repository';
import { ScreenWakeLock } from './data/screen-wake';
import { CookingFacade } from './facade/cooking.facade';
import { CookingFacadeImpl } from './facade/cooking.facade.impl';
import { CookingStore } from './store/cooking.store';
import { CookingFacadeMock, CookingMockState } from './testing/cooking.facade.mock';

// lifetime: route — provided by the `cook` route (kitchen.routes.ts), created when /cook is first
// entered. The router keeps route injectors (no auto-cleanup configured), so the kitchen screen calls
// `reset()` when it is destroyed: the recipe is forgotten and the screen wake lock released on leave.
export function provideCookingDomain(): Provider[] {
  return [CookingStore, CookingRepository, ScreenWakeLock, { provide: CookingFacade, useClass: CookingFacadeImpl }];
}

/**
 * The mock facade instead of the real one, with an optional initial state. A spec reaches it with
 * `TestBed.inject(CookingFacade) as CookingFacadeMock` (type exported by the domain's index).
 */
export function provideCookingDomainMock(state: Partial<CookingMockState> = {}): Provider[] {
  return [{ provide: CookingFacade, useFactory: () => new CookingFacadeMock(state) }];
}

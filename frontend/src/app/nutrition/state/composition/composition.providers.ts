import { Provider } from '@angular/core';
import { CompositionRepository } from './data/composition.repository';
import { CompositionFacade } from './facade/composition.facade';
import { CompositionFacadeImpl } from './facade/composition.facade.impl';
import { CompositionStore } from './store/composition.store';
import { CompositionFacadeMock, CompositionMockState } from './testing/composition.facade.mock';

// lifetime: route — provided by the `nutrition` route (nutrition.routes.ts), created when /nutrition is
// first entered. The router keeps route injectors (no auto-cleanup configured), so the nutrition screen
// calls `reset()` when it is destroyed: the recipe, its composition and the foods are forgotten on leave.
export function provideCompositionDomain(): Provider[] {
  return [CompositionStore, CompositionRepository, { provide: CompositionFacade, useClass: CompositionFacadeImpl }];
}

/**
 * The mock facade instead of the real one, with an optional initial state. A spec reaches it with
 * `TestBed.inject(CompositionFacade) as CompositionFacadeMock` (type exported by the domain's index).
 */
export function provideCompositionDomainMock(state: Partial<CompositionMockState> = {}): Provider[] {
  return [{ provide: CompositionFacade, useFactory: () => new CompositionFacadeMock(state) }];
}

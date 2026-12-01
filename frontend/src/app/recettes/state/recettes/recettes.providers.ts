import { Provider } from '@angular/core';
import { RecettesRepository } from './data/recettes.repository';
import { RecettesFacade } from './facade/recettes.facade';
import { RecettesFacadeImpl } from './facade/recettes.facade.impl';
import { RecettesStore } from './store/recettes.store';
import { RecettesFacadeMock, RecettesMockState } from './testing/recettes.facade.mock';

// lifetime: route — provided by the `recettes` route (app.routes.ts), created when /recettes is first
// entered. The router keeps route injectors (no auto-cleanup configured), so the state then lives as
// long as the app; every screen reloads what it shows when it opens, so nothing stale is displayed.
export function provideRecettesDomain(): Provider[] {
  return [RecettesStore, RecettesRepository, { provide: RecettesFacade, useClass: RecettesFacadeImpl }];
}

/**
 * The mock facade instead of the real one, with an optional initial state. A spec reaches it with
 * `TestBed.inject(RecettesFacade) as RecettesFacadeMock` (type exported by the domain's index).
 */
export function provideRecettesDomainMock(etat: Partial<RecettesMockState> = {}): Provider[] {
  return [{ provide: RecettesFacade, useFactory: () => new RecettesFacadeMock(etat) }];
}

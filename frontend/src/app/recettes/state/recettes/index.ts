// Public surface of the recettes domain: the facade contract, the models, the form rules, the
// providers. Nothing else is imported from outside the domain.
export { RecettesFacade, type CibleModification } from './facade/recettes.facade';
export * from './model/recettes.model';
export * from './model/recettes.validators';
export { provideRecettesDomain, provideRecettesDomainMock } from './recettes.providers';
export type { RecettesFacadeMock, RecettesMockState } from './testing/recettes.facade.mock';

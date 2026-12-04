// Public surface of the composition domain (the nutrition screen): the facade contract, the models,
// the rules, the providers. Nothing else is imported from outside the domain.
export { CompositionFacade } from './facade/composition.facade';
export * from './model/composition.model';
export * from './model/composition.validators';
export { provideCompositionDomain, provideCompositionDomainMock } from './composition.providers';
export type { CompositionFacadeMock, CompositionMockState } from './testing/composition.facade.mock';

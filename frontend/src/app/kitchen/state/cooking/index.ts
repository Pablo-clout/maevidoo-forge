// Public surface of the cooking domain (the kitchen mode): the facade contract, the models, the rules,
// the providers. Nothing else is imported from outside the domain.
export { CookingFacade } from './facade/cooking.facade';
export * from './model/cooking.model';
export * from './model/cooking.validators';
export { provideCookingDomain, provideCookingDomainMock } from './cooking.providers';
export type { CookingFacadeMock, CookingMockState } from './testing/cooking.facade.mock';

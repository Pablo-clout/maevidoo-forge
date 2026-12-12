// Spec helpers of the kitchen screens: open a screen by its address with the mock facade and the real
// French texts. Specs only (excluded from the app build).
import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { testTranslations } from '../core/i18n/transloco-test';
import { CookContainer } from './cook/cook-container';
import { CookingFacade, CookingFacadeMock, CookingMockState, CookingRecipe, provideCookingDomainMock } from './state/cooking';

/** Stands for the recipe card (another area): where "Quit" and "Finish" lead. */
@Component({ template: '' })
class Card {}

/** Stands for the list of recipes (another area): the page before the card. */
@Component({ template: '' })
class List {}

/** The kitchen route, with the container loaded eagerly (no route-level domain). */
const ROUTES: Routes = [
  { path: 'cook/:id', component: CookContainer },
  { path: 'recipes', component: List },
  { path: 'recipes/:id', component: Card },
];

/** Opens `url` with the mock facade in the given state. */
export async function open<T>(url: string, type: Type<T>, state: Partial<CookingMockState> = {}) {
  TestBed.configureTestingModule({
    imports: [testTranslations()],
    providers: [provideRouter(ROUTES, withComponentInputBinding()), provideCookingDomainMock(state)],
  });
  const facade = TestBed.inject(CookingFacade) as CookingFacadeMock;
  // the app's first navigation sets this up; the harness does not: without it the router would not
  // follow the history's Back (popstate)
  TestBed.inject(Router).setUpLocationChangeListener();
  const harness = await RouterTestingHarness.create();
  const screen = await harness.navigateByUrl(url, type);
  await harness.fixture.whenStable();
  const root = harness.fixture.nativeElement as HTMLElement;
  if (!root.isConnected) document.body.appendChild(root);
  return {
    screen,
    facade,
    root,
    harness,
    router: TestBed.inject(Router),
    /** Lets every pending render and promise settle. */
    stable: () => harness.fixture.whenStable(),
  };
}

/** A recipe as the kitchen mode reads it. */
export function recipe(partial: Partial<CookingRecipe> = {}): CookingRecipe {
  return {
    id: 7,
    title: 'Crêpes',
    servings: 4,
    ingredients: [
      { quantity: 200, unit: 'g', name: 'farine' },
      { quantity: 0.5, unit: null, name: 'citron' },
      { quantity: null, unit: null, name: 'sel' },
    ],
    steps: [{ text: 'Mélanger.\nLaisser reposer.' }, { text: 'Cuire.' }, { text: 'Servir chaud.' }],
    ...partial,
  };
}

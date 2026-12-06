// Spec helpers of the nutrition screen: open it by its address with the mock facade and the real
// French texts. Specs only (excluded from the app build).
import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { testTranslations } from '../core/i18n/transloco-test';
import { NutritionContainer } from './composition/nutrition-container';
import {
  Composition,
  CompositionFacade,
  CompositionFacadeMock,
  CompositionMockState,
  IngredientComposition,
  NutritionRecipe,
  Nutrients,
  provideCompositionDomainMock,
} from './state/composition';

/** Stands for the recipe card and the list (another area): where "Back" leads. */
@Component({ template: '' })
class Elsewhere {}

/** The nutrition route, with the container loaded eagerly (no route-level domain). */
const ROUTES: Routes = [
  { path: 'nutrition/:id', component: NutritionContainer },
  { path: 'recipes/:id', component: Elsewhere },
  { path: 'recipes', component: Elsewhere },
];

/** Opens `url` with the mock facade in the given state. */
export async function open<T>(url: string, type: Type<T>, state: Partial<CompositionMockState> = {}) {
  TestBed.configureTestingModule({
    imports: [testTranslations()],
    providers: [provideRouter(ROUTES, withComponentInputBinding()), provideCompositionDomainMock(state)],
  });
  const facade = TestBed.inject(CompositionFacade) as CompositionFacadeMock;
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

/** A recipe as the nutrition screen reads it. */
export function recipe(partial: Partial<NutritionRecipe> = {}): NutritionRecipe {
  return {
    id: 7,
    title: 'Crêpes',
    servings: 4,
    ingredients: [
      { quantity: 250, unit: 'g', name: 'farine' },
      { quantity: 3, unit: null, name: 'œufs' },
      { quantity: null, unit: null, name: 'sel' },
      { quantity: 1, unit: 'pincée', name: 'poudre de perlimpinpin' },
    ],
    ...partial,
  };
}

const amount = (value: number, complete = true, known = true) => ({ value, complete, known });

/** Values of a label; each one may be replaced. */
export function nutrients(partial: Partial<Nutrients> = {}): Nutrients {
  return {
    energyKcal: amount(1234),
    protein: amount(40.5),
    carbohydrates: amount(200),
    sugars: amount(12.3),
    fat: amount(30.1),
    saturatedFat: amount(10.2),
    fibre: amount(8),
    salt: amount(2.4),
    ...partial,
  };
}

/** The composition of `recipe()`: flour exact, eggs estimated (chosen), salt not counted, the last with no food. */
export function composition(partial: Partial<Composition> = {}): Composition {
  const ingredients: IngredientComposition[] = [
    { name: 'farine', food: { code: '9410', name: 'Farine de blé tendre ou froment T55' }, matchedBy: 'automatic', grams: 250, weight: 'exact' },
    { name: 'œufs', food: { code: '22000', name: 'Œuf, cru' }, matchedBy: 'chosen', grams: 150, weight: 'estimated' },
    { name: 'sel', food: { code: '11058', name: 'Sel blanc alimentaire' }, matchedBy: 'automatic', grams: null, weight: 'unknown' },
    { name: 'poudre de perlimpinpin', food: null, matchedBy: 'none', grams: null, weight: 'estimated' },
  ];
  return {
    servings: 4,
    total: nutrients(),
    perServing: nutrients({ energyKcal: amount(309), protein: amount(10.1), fibre: amount(2, false) }),
    ingredients,
    estimated: true,
    uncounted: 2,
    ...partial,
  };
}

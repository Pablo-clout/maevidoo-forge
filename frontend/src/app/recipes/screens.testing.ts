// Spec helpers of the recipes screens: open a screen by its address with the mock facade and the
// real French texts. Specs only (excluded from the app build).
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { testTranslations } from '../core/i18n/transloco-test';
import { DetailContainer } from './detail/detail-container';
import { inputGuard } from './form/input-guard';
import { ListContainer } from './list/list-container';
import { EditContainer } from './edit/edit-container';
import { NewContainer } from './new/new-container';
import { Recipe, RecipesFacade, RecipesFacadeMock, RecipesMockState, provideRecipesDomainMock } from './state/recipes';

/** A page that is not a recipes screen, to leave a form to. */
@Component({ template: '' })
class Elsewhere {}

/** The recipes routes, with the containers loaded eagerly (no route-level domain). */
const ROUTES: Routes = [
  { path: 'recipes', component: ListContainer },
  { path: 'recipes/new', component: NewContainer, canDeactivate: [inputGuard] },
  { path: 'recipes/:id', component: DetailContainer },
  { path: 'recipes/:id/edit', component: EditContainer, canDeactivate: [inputGuard] },
  { path: 'elsewhere', component: Elsewhere },
];

/** Opens `url` with the mock facade in the given state; `before` acts on the facade before the screen opens. */
export async function open<T>(
  url: string,
  type: Type<T>,
  state: Partial<RecipesMockState> = {},
  before?: (facade: RecipesFacadeMock) => void,
) {
  TestBed.configureTestingModule({
    imports: [testTranslations()],
    providers: [provideRouter(ROUTES, withComponentInputBinding()), provideRecipesDomainMock(state)],
  });
  const facade = TestBed.inject(RecipesFacade) as RecipesFacadeMock;
  before?.(facade);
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

/** A recipe as the API would return it. */
export function recipe(partial: Partial<Recipe> = {}): Recipe {
  return {
    id: 7,
    title: 'Crêpes',
    servings: 4,
    category: 'dessert',
    ingredients: [
      { quantity: 200, unit: 'g', name: 'farine' },
      { quantity: 0.5, unit: null, name: 'citron' },
      { quantity: null, unit: null, name: 'sel' },
    ],
    steps: [{ text: 'Mélanger.\nLaisser reposer.' }, { text: 'Cuire.' }],
    tags: [],
    photos: [],
    version: 3,
    createdAt: '2026-12-01T09:00:00Z',
    editedAt: '2026-12-01T09:00:00Z',
    ...partial,
  };
}

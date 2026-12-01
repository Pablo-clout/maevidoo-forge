// Spec helpers of the recettes screens: open a screen by its address with the mock facade and the
// real French texts. Specs only (excluded from the app build).
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { traductionsDeTest } from '../core/i18n/transloco-test';
import { FicheContainer } from './fiche/fiche-container';
import { gardeSaisie } from './formulaire/garde-saisie';
import { ListeContainer } from './liste/liste-container';
import { ModificationContainer } from './modification/modification-container';
import { NouvelleContainer } from './nouvelle/nouvelle-container';
import { Recette, RecettesFacade, RecettesFacadeMock, RecettesMockState, provideRecettesDomainMock } from './state/recettes';

/** A page that is not a recettes screen, to leave a form to. */
@Component({ template: '' })
class Ailleurs {}

/** The recettes routes, with the containers loaded eagerly (no route-level domain). */
const ROUTES: Routes = [
  { path: 'recettes', component: ListeContainer },
  { path: 'recettes/nouvelle', component: NouvelleContainer, canDeactivate: [gardeSaisie] },
  { path: 'recettes/:id', component: FicheContainer },
  { path: 'recettes/:id/modifier', component: ModificationContainer, canDeactivate: [gardeSaisie] },
  { path: 'ailleurs', component: Ailleurs },
];

/** Opens `url` with the mock facade in the given state. */
export async function ouvrir<T>(url: string, type: Type<T>, etat: Partial<RecettesMockState> = {}) {
  TestBed.configureTestingModule({
    imports: [traductionsDeTest()],
    providers: [provideRouter(ROUTES), provideRecettesDomainMock(etat)],
  });
  const facade = TestBed.inject(RecettesFacade) as RecettesFacadeMock;
  const harnais = await RouterTestingHarness.create();
  const ecran = await harnais.navigateByUrl(url, type);
  await harnais.fixture.whenStable();
  const racine = harnais.fixture.nativeElement as HTMLElement;
  if (!racine.isConnected) document.body.appendChild(racine);
  return {
    ecran,
    facade,
    racine,
    harnais,
    router: TestBed.inject(Router),
    /** Lets every pending render and promise settle. */
    stable: () => harnais.fixture.whenStable(),
  };
}

/** A recipe as the API would return it. */
export function recette(partiel: Partial<Recette> = {}): Recette {
  return {
    id: 7,
    titre: 'Crêpes',
    portions: 4,
    ingredients: [
      { quantite: 200, unite: 'g', nom: 'farine' },
      { quantite: 0.5, unite: null, nom: 'citron' },
      { quantite: null, unite: null, nom: 'sel' },
    ],
    etapes: [{ texte: 'Mélanger.\nLaisser reposer.' }, { texte: 'Cuire.' }],
    version: 3,
    creeeLe: '2026-12-01T09:00:00Z',
    modifieeLe: '2026-12-01T09:00:00Z',
    ...partiel,
  };
}

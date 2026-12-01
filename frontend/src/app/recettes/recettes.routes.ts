import { Routes } from '@angular/router';
import { FOCUS_PAR_L_ECRAN } from '../core/navigation/focus-arrivee';
import { gardeSaisie } from './formulaire/garde-saisie';
import { provideRecettesDomain } from './state/recettes';

/** Routes of the recettes area; titles are Transloco keys (core/navigation/titre-document.ts). */
export const RECETTES_ROUTES: Routes = [
  {
    path: '',
    providers: [provideRecettesDomain()],
    children: [
      { path: '', title: 'titres.liste', loadComponent: () => import('./liste/liste-container').then((m) => m.ListeContainer) },
      {
        path: 'nouvelle',
        title: 'titres.nouvelle',
        // AC-3: the focus goes to the title field when the form opens, not to the heading.
        data: { [FOCUS_PAR_L_ECRAN]: true },
        canDeactivate: [gardeSaisie],
        loadComponent: () => import('./nouvelle/nouvelle-container').then((m) => m.NouvelleContainer),
      },
      { path: ':id', title: 'titres.recette', loadComponent: () => import('./fiche/fiche-container').then((m) => m.FicheContainer) },
      {
        path: ':id/modifier',
        title: 'titres.modifierChargement',
        canDeactivate: [gardeSaisie],
        loadComponent: () => import('./modification/modification-container').then((m) => m.ModificationContainer),
      },
    ],
  },
];

import { Routes } from '@angular/router';
import { FOCUS_BY_SCREEN } from '../core/navigation/focus-arrival';
import { provideCookingDomain } from './state/cooking';

/** Routes of the kitchen area (mounted at /cook); titles are Transloco keys (core/navigation/document-title.ts). */
export const KITCHEN_ROUTES: Routes = [
  {
    path: '',
    providers: [provideCookingDomain()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: '/recipes' },
      {
        path: ':id',
        title: 'titles.cook',
        // the screen moves the focus itself: to its heading on arrival, never on a change of step
        data: { [FOCUS_BY_SCREEN]: true },
        loadComponent: () => import('./cook/cook-container').then((m) => m.CookContainer),
      },
    ],
  },
];

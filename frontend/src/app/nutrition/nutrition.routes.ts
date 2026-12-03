import { Routes } from '@angular/router';
import { FOCUS_BY_SCREEN } from '../core/navigation/focus-arrival';
import { provideCompositionDomain } from './state/composition';

/** Routes of the nutrition area (mounted at /nutrition); titles are Transloco keys (core/navigation/document-title.ts). */
export const NUTRITION_ROUTES: Routes = [
  {
    path: '',
    providers: [provideCompositionDomain()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: '/recipes' },
      {
        path: ':id',
        // no route `title`: the screen sets the document title itself (it names the recipe once loaded);
        // it moves the focus itself too: to its heading once the recipe (or its state) is shown
        data: { [FOCUS_BY_SCREEN]: true },
        loadComponent: () => import('./composition/nutrition-container').then((m) => m.NutritionContainer),
      },
    ],
  },
];

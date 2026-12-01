import { Routes } from '@angular/router';
import { FOCUS_PAR_L_Screen } from '../core/navigation/focus-arrival';
import { inputGuard } from './form/input-guard';
import { provideRecipesDomain } from './state/recipes';

/** Routes of the recipes area; titles are Transloco keys (core/navigation/document-title.ts). */
export const Recipes_ROUTES: Routes = [
  {
    path: '',
    providers: [provideRecipesDomain()],
    children: [
      { path: '', title: 'titles.list', loadComponent: () => import('./list/list-container').then((m) => m.ListContainer) },
      {
        path: 'new',
        title: 'titles.new',
        // AC-3: the focus goes to the title field when the form opens, not to the heading.
        data: { [FOCUS_PAR_L_Screen]: true },
        canDeactivate: [inputGuard],
        loadComponent: () => import('./new/new-container').then((m) => m.NewContainer),
      },
      { path: ':id', title: 'titles.recipe', loadComponent: () => import('./detail/detail-container').then((m) => m.DetailContainer) },
      {
        path: ':id/edit',
        title: 'titles.editLoading',
        canDeactivate: [inputGuard],
        loadComponent: () => import('./edit/edit-container').then((m) => m.EditContainer),
      },
    ],
  },
];

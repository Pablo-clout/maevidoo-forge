import { Routes } from '@angular/router';

// Route table: each area is mounted by a lazy import of its own routes (the area provides its
// domains there). This dynamic import is the only place the shared code names an area
// (tools/areas-check.mjs → ROUTES_TABLE).
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'recipes' },
  { path: 'recipes', loadChildren: () => import('./recipes/recipes.routes').then((m) => m.Recipes_ROUTES) },
  { path: '**', redirectTo: 'recipes' },
];

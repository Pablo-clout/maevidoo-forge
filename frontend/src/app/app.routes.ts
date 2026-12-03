import { Routes } from '@angular/router';

// Route table: each area is mounted by a lazy import of its own routes (the area provides its
// domains there). This dynamic import is the only place the shared code names an area
// (tools/areas-check.mjs → ROUTES_TABLE).
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'recipes' },
  { path: 'recipes', loadChildren: () => import('./recipes/recipes.routes').then((m) => m.RECIPES_ROUTES) },
  { path: 'cook', loadChildren: () => import('./kitchen/kitchen.routes').then((m) => m.KITCHEN_ROUTES) },
  { path: 'nutrition', loadChildren: () => import('./nutrition/nutrition.routes').then((m) => m.NUTRITION_ROUTES) },
  { path: '**', redirectTo: 'recipes' },
];

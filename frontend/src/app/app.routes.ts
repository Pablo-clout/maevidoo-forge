import { Routes } from '@angular/router';

// Route table: each area is mounted by a lazy import of its own routes (the area provides its
// domains there). This dynamic import is the only place the shared code names an area
// (tools/areas-check.mjs → TABLE_DES_ROUTES).
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'recettes' },
  { path: 'recettes', loadChildren: () => import('./recettes/recettes.routes').then((m) => m.RECETTES_ROUTES) },
  { path: '**', redirectTo: 'recettes' },
];

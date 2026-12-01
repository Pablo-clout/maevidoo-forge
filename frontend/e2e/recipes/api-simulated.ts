import { Page, Route } from '@playwright/test';

// In-browser simulation of `/api/recipes`, after the contract of
// docs/api-recipes.md (statuses, bodies, error codes).

interface Recipe {
  id: number;
  title: string;
  servings: number;
  ingredients: { quantity: number | null; unit: string | null; name: string }[];
  steps: { text: string }[];
  version: number;
  createdAt: string;
  editedAt: string;
}

const PROBLEME = 'application/problem+json';

/** Installs the simulated API on `page`; returns its store, to look at or change from the test. */
export async function simulerApi(page: Page, start: Recipe[] = []) {
  const recipes = new Map<number, Recipe>(start.map((r) => [r.id, r]));
  let next = Math.max(0, ...start.map((r) => r.id)) + 1;
  const requests: string[] = [];
  const now = () => new Date().toISOString();
  const error = (route: Route, status: number, code: string) =>
    route.fulfill({ status, contentType: PROBLEME, body: JSON.stringify({ type: 'about:blank', title: code, status, code }) });

  await page.route('**/api/recipes**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const methode = request.method();
    requests.push(`${methode} ${path}`);
    const brut = /^\/api\/recipes\/([^/]+)$/.exec(path)?.[1];
    const id = brut !== undefined && /^\d+$/.test(brut) ? Number(brut) : null;

    if (path === '/api/recipes' && methode === 'GET') {
      const list = [...recipes.values()]
        .sort((a, b) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }))
        .map(({ id, title, servings, editedAt }) => ({ id, title, servings, editedAt }));
      return route.fulfill({ json: list });
    }
    if (path === '/api/recipes' && methode === 'POST') {
      const input = request.postDataJSON();
      const recipe: Recipe = { ...input, id: next++, version: 0, createdAt: now(), editedAt: now() };
      recipes.set(recipe.id, recipe);
      return route.fulfill({ status: 201, json: recipe, headers: { Location: `/api/recipes/${recipe.id}` } });
    }
    const existing = brut !== undefined && id !== null ? recipes.get(id) : undefined;
    if (!existing) return error(route, 404, 'recipe_not_found');
    if (methode === 'GET') return route.fulfill({ json: existing });
    if (methode === 'PUT') {
      const { title, servings, ingredients, steps, version } = request.postDataJSON();
      if (version !== existing.version) return error(route, 409, 'stale_version');
      const edited = { ...existing, title, servings, ingredients, steps, version: version + 1, editedAt: now() };
      recipes.set(existing.id, edited);
      return route.fulfill({ json: edited });
    }
    if (methode === 'DELETE') {
      recipes.delete(existing.id);
      return route.fulfill({ status: 204, body: '' });
    }
    return error(route, 400, 'unreadable_request');
  });

  return { recipes, requests };
}

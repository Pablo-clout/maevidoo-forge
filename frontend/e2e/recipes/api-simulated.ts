import { Page, Route } from '@playwright/test';

// In-browser simulation of `/api/recipes`, after the contract of
// docs/api-recipes.md (statuses, bodies, error codes).

interface Recipe {
  id: number;
  title: string;
  servings: number;
  category: string;
  ingredients: { quantity: number | null; unit: string | null; name: string }[];
  steps: { text: string }[];
  tags: string[];
  version: number;
  createdAt: string;
  editedAt: string;
}

const PROBLEM_JSON = 'application/problem+json';

/** Lower case, no accents: the API's comparison of words. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();

/** The API's search: every word found in the title, an ingredient or a tag. */
function matches(recipe: Recipe, query: URLSearchParams): boolean {
  const words = fold(query.get('q') ?? '').split(/\s+/).filter(Boolean);
  const text = fold([recipe.title, ...recipe.ingredients.map((i) => i.name), ...recipe.tags].join('\n'));
  const category = query.get('category');
  const tags = query.getAll('tag').map((t) => t.trim().toLowerCase());
  return words.every((w) => text.includes(w)) && (!category || recipe.category === category) && tags.every((t) => recipe.tags.includes(t));
}

/** The API's cleaning of the tags. */
const cleanTags = (tags: string[] | undefined) => [...new Set((tags ?? []).map((t) => t.trim().replace(/\s+/g, ' ').toLowerCase()))];

/** Installs the simulated API on `page`; returns its store, to look at or change from the test. */
export async function simulateApi(page: Page, start: Recipe[] = []) {
  const recipes = new Map<number, Recipe>(start.map((r) => [r.id, r]));
  let next = Math.max(0, ...start.map((r) => r.id)) + 1;
  const requests: string[] = [];
  const now = () => new Date().toISOString();
  const error = (route: Route, status: number, code: string) =>
    route.fulfill({ status, contentType: PROBLEM_JSON, body: JSON.stringify({ type: 'about:blank', title: code, status, code }) });

  await page.route('**/api/recipes**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    requests.push(`${method} ${path}`);
    const raw = /^\/api\/recipes\/([^/]+)$/.exec(path)?.[1];
    const id = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : null;

    if (path === '/api/recipes/tags' && method === 'GET') {
      const query = new URL(request.url()).searchParams;
      const typed = fold((query.get('q') ?? '').trim());
      const size = Number(query.get('size') ?? 20);
      const counts = new Map<string, number>();
      for (const r of recipes.values()) for (const t of r.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
      const all = [...counts]
        .filter(([name]) => fold(name).includes(typed))
        .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
        .map(([name, n]) => ({ name, recipes: n }));
      const items = all.slice(0, size);
      return route.fulfill({ json: { items, page: 0, size, totalItems: all.length, totalPages: Math.ceil(all.length / size) } });
    }
    if (path === '/api/recipes' && method === 'GET') {
      const query = new URL(request.url()).searchParams;
      const number = Number(query.get('page') ?? 0);
      const size = Number(query.get('size') ?? 20);
      const all = [...recipes.values()]
        .filter((r) => matches(r, query))
        .sort((a, b) => a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' }) || a.id - b.id)
        .map(({ id, title, servings, category, tags, editedAt }) => ({ id, title, servings, category, tags, editedAt }));
      const items = all.slice(number * size, (number + 1) * size);
      return route.fulfill({ json: { items, page: number, size, totalItems: all.length, totalPages: Math.ceil(all.length / size) } });
    }
    if (path === '/api/recipes' && method === 'POST') {
      const input = request.postDataJSON();
      const recipe: Recipe = { ...input, tags: cleanTags(input.tags), id: next++, version: 0, createdAt: now(), editedAt: now() };
      recipes.set(recipe.id, recipe);
      return route.fulfill({ status: 201, json: recipe, headers: { Location: `/api/recipes/${recipe.id}` } });
    }
    const existing = raw !== undefined && id !== null ? recipes.get(id) : undefined;
    if (!existing) return error(route, 404, 'recipe_not_found');
    if (method === 'GET') return route.fulfill({ json: existing });
    if (method === 'PUT') {
      const { title, servings, category, ingredients, steps, tags, version } = request.postDataJSON();
      if (version !== existing.version) return error(route, 409, 'stale_version');
      const edited = { ...existing, title, servings, category, ingredients, steps, tags: cleanTags(tags), version: version + 1, editedAt: now() };
      recipes.set(existing.id, edited);
      return route.fulfill({ json: edited });
    }
    if (method === 'DELETE') {
      recipes.delete(existing.id);
      return route.fulfill({ status: 204, body: '' });
    }
    return error(route, 400, 'unreadable_request');
  });

  return { recipes, requests };
}

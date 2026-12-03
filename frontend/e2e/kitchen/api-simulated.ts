import { Page } from '@playwright/test';

// In-browser simulation of `GET /api/recipes/{id}` — the one call the kitchen mode and the recipe card
// make — after the contract of docs/api-recipes.md. (The kitchen area does not import the recipes
// area's fuller simulation: areas.json borders hold for the e2e folders too.)

export interface Recipe {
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

/** A recipe as the API returns it. */
export function recipe(partial: Partial<Recipe> = {}): Recipe {
  return {
    id: 1,
    title: 'Crêpes de la Chandeleur',
    servings: 4,
    category: 'dessert',
    ingredients: [
      { quantity: 250, unit: 'g', name: 'farine' },
      { quantity: 0.5, unit: 'l', name: 'lait' },
      { quantity: 3, unit: null, name: 'œufs' },
      { quantity: null, unit: null, name: 'sel' },
    ],
    steps: [
      { text: 'Mélanger la farine et le sel.' },
      { text: 'Ajouter les œufs puis le lait petit à petit.\nLaisser reposer une heure.' },
      { text: 'Cuire à la poêle, une louche à la fois.' },
    ],
    tags: [],
    version: 0,
    createdAt: '2026-12-01T09:00:00Z',
    editedAt: '2026-12-01T09:00:00Z',
    ...partial,
  };
}

/**
 * Installs the simulated API on `page`. `failing` = the API answers 500 (until set back to false);
 * an unknown id answers 404 `recipe_not_found`.
 */
export async function simulateApi(page: Page, start: Recipe[] = []) {
  const recipes = new Map<number, Recipe>(start.map((r) => [r.id, r]));
  const state = { failing: false, requests: [] as string[] };
  await page.route('**/api/recipes/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    state.requests.push(`${request.method()} ${path}`);
    const problem = (status: number, code: string) =>
      route.fulfill({
        status,
        contentType: 'application/problem+json',
        body: JSON.stringify({ type: 'about:blank', title: code, status, code }),
      });
    if (state.failing) return problem(500, 'internal_error');
    const raw = /^\/api\/recipes\/(\d+)$/.exec(path)?.[1];
    const found = raw ? recipes.get(Number(raw)) : undefined;
    if (request.method() !== 'GET') return problem(400, 'unreadable_request');
    if (!found) return problem(404, 'recipe_not_found');
    return route.fulfill({ json: found });
  });
  return { recipes, state };
}

/**
 * Replaces the browser's Screen Wake Lock before the app starts: `granted` (a lock that is held),
 * `refused` (the request is rejected) or `absent` (no API at all). `window.__wakeLocks` counts the
 * requests and the releases.
 */
export async function simulateWakeLock(page: Page, mode: 'granted' | 'refused' | 'absent'): Promise<void> {
  await page.addInitScript((mode) => {
    const counts = { requests: 0, releases: 0 };
    (window as unknown as { __wakeLocks: typeof counts }).__wakeLocks = counts;
    if (mode === 'absent') {
      Object.defineProperty(Navigator.prototype, 'wakeLock', {
        get: () => undefined,
        configurable: true,
      });
      return;
    }
    const api = {
      request: async () => {
        counts.requests++;
        if (mode === 'refused') throw new DOMException('Refused', 'NotAllowedError');
        const sentinel = new EventTarget() as EventTarget & {
          release(): Promise<void>;
          released: boolean;
        };
        sentinel.released = false;
        sentinel.release = async () => {
          counts.releases++;
          sentinel.released = true;
        };
        return sentinel;
      },
    };
    Object.defineProperty(Navigator.prototype, 'wakeLock', { get: () => api, configurable: true });
  }, mode);
}

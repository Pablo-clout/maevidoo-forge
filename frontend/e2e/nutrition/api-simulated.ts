import { Page } from '@playwright/test';

// In-browser simulation of the calls the nutrition screen and the recipe card make, after the contracts
// of docs/api-recipes.md (`GET /api/recipes/{id}`) and docs/api-nutrition.md (composition, foods,
// choices), with a small food table instead of Ciqual. (The nutrition area does not import another
// area's simulation: areas.json borders hold for the e2e folders too.)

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
    steps: [{ text: 'Mélanger.' }, { text: 'Cuire à la poêle.' }],
    tags: [],
    version: 0,
    createdAt: '2026-12-01T09:00:00Z',
    editedAt: '2026-12-01T09:00:00Z',
    ...partial,
  };
}

const NUTRIENTS = ['energyKcal', 'protein', 'carbohydrates', 'sugars', 'fat', 'saturatedFat', 'fibre', 'salt'] as const;
type Key = (typeof NUTRIENTS)[number];

/** A food of the simulated table: values per 100 g (null = the table has no value), a weight per piece. */
interface TableFood {
  code: string;
  name: string;
  per100: Record<Key, number | null>;
  piece?: number;
}

const values = (...v: (number | null)[]): Record<Key, number | null> =>
  Object.fromEntries(NUTRIENTS.map((k, i) => [k, v[i]])) as Record<Key, number | null>;

/** The foods of the simulation (values close to Ciqual's). */
export const FOODS: TableFood[] = [
  { code: '9410', name: 'Farine de blé tendre ou froment T55', per100: values(343, 10.1, 70.6, 1.6, 1.2, 0.2, 4.3, 0) },
  { code: '9440', name: 'Farine de blé tendre ou froment T65', per100: values(340, 11, 68.5, 1.4, 1.4, 0.3, 4.8, 0) },
  { code: '9510', name: 'Farine de seigle', per100: values(336, 8.4, 68.8, 1, 1.6, 0.2, 13, 0) },
  { code: '19041', name: 'Lait demi-écrémé, UHT', per100: values(46, 3.3, 4.8, 4.8, 1.6, 1, 0, 0.1) },
  { code: '22000', name: 'Œuf, cru', per100: values(140, 12.7, 0.3, 0.3, 9.8, 2.6, null, 0.4), piece: 50 },
  { code: '11058', name: 'Sel blanc alimentaire', per100: values(0, 0, 0, 0, 0, 0, 0, 99.8) },
];

/** The automatic match of an ingredient name (folded). */
const AUTOMATIC: Record<string, string> = { farine: '9410', lait: '19041', oeufs: '22000', oeuf: '22000', sel: '11058' };
const GRAMS_PER_UNIT: Record<string, { grams: number; exact: boolean }> = {
  g: { grams: 1, exact: true },
  kg: { grams: 1000, exact: true },
  mg: { grams: 0.001, exact: true },
  ml: { grams: 1, exact: false },
  cl: { grams: 10, exact: false },
  l: { grams: 1000, exact: false },
};

/** The key of an ingredient name, as the contract folds it. */
export function fold(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

interface Line {
  quantity: number | null;
  unit: string | null;
  name: string;
}

function compose(body: { servings: number; ingredients: Line[] }, choices: Map<string, string>) {
  const total = Object.fromEntries(NUTRIENTS.map((k) => [k, { value: 0, complete: true }])) as Record<Key, { value: number; complete: boolean }>;
  let estimated = false;
  let uncounted = 0;
  const ingredients = body.ingredients.map((line) => {
    const chosen = choices.get(fold(line.name));
    const code = chosen ?? AUTOMATIC[fold(line.name)];
    const food = FOODS.find((f) => f.code === code) ?? null;
    let grams: number | null = null;
    let weight: 'exact' | 'estimated' | 'unknown' = 'unknown';
    if (food && line.quantity !== null) {
      const unit = line.unit ? GRAMS_PER_UNIT[line.unit] : undefined;
      if (unit) [grams, weight] = [line.quantity * unit.grams, unit.exact ? 'exact' : 'estimated'];
      else if (!line.unit && food.piece) [grams, weight] = [line.quantity * food.piece, 'estimated'];
    }
    if (food && grams !== null) {
      if (weight === 'estimated') estimated = true;
      for (const k of NUTRIENTS) {
        const per100 = food.per100[k];
        if (per100 === null) total[k].complete = false;
        else total[k].value += (per100 * grams) / 100;
      }
    } else uncounted++;
    return {
      name: line.name,
      food: food ? { code: food.code, name: food.name } : null,
      matchedBy: chosen ? 'chosen' : food ? 'automatic' : 'none',
      grams: grams === null ? null : Math.round(grams),
      weight: food && grams !== null ? weight : 'unknown',
    };
  });
  const round = (k: Key, v: number) => (k === 'energyKcal' ? Math.round(v) : Math.round(v * 10) / 10);
  const out = (divide: number) =>
    Object.fromEntries(NUTRIENTS.map((k) => [k, { value: round(k, total[k].value / divide), complete: total[k].complete }]));
  return { servings: body.servings, total: out(1), perServing: out(body.servings), ingredients, estimated, uncounted };
}

/**
 * Installs the simulated API on `page`. `failing` lists the calls that answer 500 until removed
 * (`recipe`, `composition`, `foods`, `choices`); an unknown recipe id answers 404 `recipe_not_found`.
 * `requests` records each call ("PUT /api/nutrition/choices {…}").
 */
export async function simulateApi(page: Page, start: Recipe[] = []) {
  const recipes = new Map<number, Recipe>(start.map((r) => [r.id, r]));
  const choices = new Map<string, string>();
  const state = { failing: new Set<string>(), requests: [] as string[] };
  const problem = (status: number, code: string) => ({
    status,
    contentType: 'application/problem+json',
    body: JSON.stringify({ type: 'about:blank', title: code, status, code }),
  });
  await page.route('**/api/recipes/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    state.requests.push(`${request.method()} ${path}`);
    if (state.failing.has('recipe')) return route.fulfill(problem(500, 'internal_error'));
    const found = recipes.get(Number(/^\/api\/recipes\/(\d+)$/.exec(path)?.[1]));
    if (request.method() !== 'GET') return route.fulfill(problem(400, 'unreadable_request'));
    if (!found) return route.fulfill(problem(404, 'recipe_not_found'));
    return route.fulfill({ json: found });
  });
  await page.route('**/api/nutrition/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const call = url.pathname.replace('/api/nutrition/', '');
    state.requests.push(`${request.method()} ${url.pathname}${url.search} ${request.postData() ?? ''}`.trim());
    if (state.failing.has(call)) return route.fulfill(problem(500, 'internal_error'));
    if (call === 'composition' && request.method() === 'POST') {
      return route.fulfill({ json: compose(request.postDataJSON(), choices) });
    }
    if (call === 'foods' && request.method() === 'GET') {
      const words = fold(url.searchParams.get('q') ?? '').split(' ').filter(Boolean);
      if (words.length === 0) return route.fulfill(problem(400, 'invalid_input'));
      const content = FOODS.filter((f) => words.every((w) => fold(f.name).includes(w))).map((f) => ({ code: f.code, name: f.name }));
      return route.fulfill({ json: { content, page: 0, size: 20, totalElements: content.length, totalPages: 1 } });
    }
    if (call === 'choices' && request.method() === 'PUT') {
      const body = request.postDataJSON() as { ingredient: string; foodCode: string };
      const food = FOODS.find((f) => f.code === body.foodCode);
      if (!food) return route.fulfill(problem(400, 'invalid_input'));
      choices.set(fold(body.ingredient), food.code);
      return route.fulfill({ json: { ingredient: fold(body.ingredient), food: { code: food.code, name: food.name } } });
    }
    if (call === 'choices' && request.method() === 'DELETE') {
      choices.delete(fold(url.searchParams.get('ingredient') ?? ''));
      return route.fulfill({ status: 204 });
    }
    return route.fulfill(problem(400, 'unreadable_request'));
  });
  return { recipes, choices, state };
}

import { Page } from '@playwright/test';

// In-browser simulation of the calls the nutrition screen and the recipe card make, after the contracts
// of docs/api-recipes.md (`GET /api/recipes/{id}`) and docs/api-nutrition.md (composition, foods,
// choices, as amended at the end review), on a few real lines of the API's data files
// (backend/src/main/resources/nutrition/*.csv) instead of the whole Ciqual table. (The nutrition area does not import another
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

/** A food of the simulated table: values per 100 g in the order of NUTRIENTS (null = Ciqual's "-"). */
interface TableFood {
  code: string;
  name: string;
  per100: Record<Key, number | null>;
}

const values = (...v: (number | null)[]): Record<Key, number | null> =>
  Object.fromEntries(NUTRIENTS.map((k, i) => [k, v[i]])) as Record<Key, number | null>;

/**
 * A few foods of backend/src/main/resources/nutrition/ciqual-2025.csv, with their real codes, names and
 * values ("< x" and "traces" read as 0, "-" as null).
 */
export const FOODS: TableFood[] = [
  { code: '9436', name: 'Farine de blé tendre ou froment T55 (pour pains)', per100: values(350, 9.03, 73.7, 1.5, 1, 0.19, 3.2, 0) },
  { code: '9440', name: 'Farine de blé tendre ou froment T45 (pour pâtisserie)', per100: values(355, 8.44, 76.5, 0.44, 0.82, 0.13, 2.5, 0.098) },
  { code: '9435', name: 'Farine de blé tendre ou froment T65', per100: values(346, 10, 71.5, 1.5, 1, null, 3.5, 0.03) },
  { code: '9532', name: 'Farine de seigle T85', per100: values(345, 9.82, 68.7, 0.93, 1.33, 0.15, 8, 0.005) },
  { code: '19033', name: 'Lait demi-écrémé (aliment moyen)', per100: values(47.5, 3.46, 4.97, 4.91, 1.55, 0.98, 0, 0.087) },
  { code: '22000', name: 'Oeuf cru', per100: values(140, 12.8, 0.06, 0.06, 9.83, 2.64, 0, 0.31) },
  {
    code: '11017',
    name: 'Sel blanc alimentaire, non iodé, non fluoré (marin, ignigène ou gemme)',
    per100: values(0, 0, 0, 0, 0, 0, 0, 97.8),
  },
];

/** default-foods.csv (its lines for these foods): ingredient → code. */
const DEFAULT_FOODS: Record<string, string> = { farine: '9436', lait: '19033', oeuf: '22000', sel: '11017' };
/** pieces.csv (its line for these foods): grams of one piece. */
const PIECES: Record<string, number> = { '22000': 50 };
/** units.csv (a part of it): grams of one unit and whether that weight is exact. */
const UNITS: [string, number, boolean][] = [
  ['g', 1, true],
  ['gr', 1, true],
  ['gramme', 1, true],
  ['kg', 1000, true],
  ['mg', 0.001, true],
  ['ml', 1, false],
  ['cl', 10, false],
  ['dl', 100, false],
  ['l', 1000, false],
  ['litre', 1000, false],
  ['cuillère à soupe', 15, false],
  ['c. à soupe', 15, false],
  ['càs', 15, false],
  ['cuillère à café', 5, false],
  ['càc', 5, false],
  ['pincée', 0.5, false],
];

/** TextFold: lower case, no accents, œ → oe, æ → ae. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const ARTICLES = new Set(['de', 'd', 'du', 'des', 'le', 'la', 'l', 'les']);
const singular = (w: string) => (w.length >= 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w);
const split = (text: string, keepBrackets = false) =>
  (keepBrackets ? fold(text) : fold(text).replace(/\([^)]*\)?/g, ' '))
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
/** The words of a food name: folded, brackets dropped, each without its plural s/x. */
const wordsOf = (text: string) => split(text).map(singular);
/** The words of an ingredient name or a search: the same, leading articles dropped too; brackets kept as words when asked. */
function ingredientWords(name: string, keepBrackets = false): string[] {
  const words = split(name, keepBrackets);
  let start = 0;
  while (start < words.length - 1 && ARTICLES.has(words[start])) start++;
  return words.slice(start).map(singular);
}
/** The key of a choice (contract § Ingredient name key): the words in brackets are kept, « farine (T45) » ≠ « farine ». */
export const keyOf = (name: string) => ingredientWords(name, true).join(' ');
const clean = (name: string) => name.trim().replace(/\s+/g, ' ');
const unitKey = (unit: string) => wordsOf(unit.replace(/\./g, '')).join(' ');
const UNIT_BY_KEY = new Map(UNITS.map(([unit, grams, exact]) => [unitKey(unit), { grams, exact }]));

/** The automatic match (contract § Matching, FoodMatcher): the default list, else a food whose words start with the name's. */
function automatic(name: string): TableFood | null {
  const words = ingredientWords(name);
  if (words.length === 0) return null;
  const byDefault = DEFAULT_FOODS[words.join(' ')];
  if (byDefault) return FOODS.find((f) => f.code === byDefault) ?? null;
  const candidates = FOODS.filter((f) => {
    const fw = wordsOf(f.name);
    return words.every((w, i) => fw[i] === w);
  });
  const raw = (f: TableFood) => (wordsOf(f.name).some((w) => w === 'cru' || w === 'crue') ? 0 : 1);
  candidates.sort((a, b) => raw(a) - raw(b) || a.name.length - b.name.length || Number(a.code) - Number(b.code));
  return candidates[0] ?? null;
}

interface Line {
  quantity: number | null;
  unit: string | null;
  name: string;
}

/** The weight of a line (WeightEstimator): exact masses; volumes, measures and pieces estimated; else unknown. */
function weigh(line: Line, food: TableFood | null, fallback: TableFood | null): { grams: number | null; weight: 'exact' | 'estimated' | 'unknown' } {
  if (line.quantity === null) return { grams: null, weight: 'unknown' };
  if (!line.unit) {
    const piece = food ? (PIECES[food.code] ?? (fallback ? PIECES[fallback.code] : undefined)) : undefined;
    return piece === undefined ? { grams: null, weight: 'unknown' } : { grams: line.quantity * piece, weight: 'estimated' };
  }
  const unit = UNIT_BY_KEY.get(unitKey(line.unit));
  return unit ? { grams: line.quantity * unit.grams, weight: unit.exact ? 'exact' : 'estimated' } : { grams: null, weight: 'unknown' };
}

function compose(body: { servings: number; ingredients: Line[] }, choices: Map<string, string>) {
  const total = Object.fromEntries(NUTRIENTS.map((k) => [k, { value: 0, complete: true }])) as Record<Key, { value: number; complete: boolean }>;
  let estimated = false;
  let counted = 0;
  const ingredients = body.ingredients.map((line) => {
    const chosen = FOODS.find((f) => f.code === choices.get(keyOf(line.name))) ?? null;
    const matched = automatic(line.name);
    const food = chosen ?? matched;
    const { grams, weight } = weigh(line, food, matched);
    if (food && grams !== null) {
      counted++;
      if (weight === 'estimated') estimated = true;
      for (const k of NUTRIENTS) {
        const per100 = food.per100[k];
        if (per100 === null) total[k].complete = false;
        else total[k].value += (per100 * grams) / 100;
      }
    }
    return {
      name: line.name,
      food: food ? { code: food.code, name: food.name } : null,
      matchedBy: chosen ? 'chosen' : food ? 'automatic' : 'none',
      // a line with no food keeps the weight of its unit, but nothing is counted (NutritionService)
      grams: food && grams !== null ? Math.round(grams) : null,
      weight,
    };
  });
  const round = (k: Key, v: number) => (k === 'energyKcal' ? Math.round(v) : Math.round(v * 10) / 10);
  const out = (divide: number) =>
    Object.fromEntries(NUTRIENTS.map((k) => [k, { value: round(k, total[k].value / divide), complete: total[k].complete }]));
  return { servings: body.servings, total: out(1), perServing: out(body.servings), ingredients, estimated, uncounted: ingredients.length - counted };
}

/** The food search (contract § Food search, as amended). */
function search(q: string): { code: string; name: string }[] | null {
  const words = ingredientWords(q);
  if (words.length === 0) return null;
  return FOODS.filter((f) => words.every((w) => fold(f.name).includes(w)))
    .sort(
      (a, b) =>
        (fold(a.name).startsWith(words[0]) ? 0 : 1) - (fold(b.name).startsWith(words[0]) ? 0 : 1) ||
        a.name.length - b.name.length ||
        Number(a.code) - Number(b.code),
    )
    .map((f) => ({ code: f.code, name: f.name }));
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
      const items = search(url.searchParams.get('q') ?? '');
      if (items === null) return route.fulfill(problem(400, 'invalid_input'));
      // Page of docs/api-recipes.md: { items, page, size, totalItems, totalPages }
      return route.fulfill({ json: { items: items.slice(0, 20), page: 0, size: 20, totalItems: items.length, totalPages: Math.ceil(items.length / 20) } });
    }
    if (call === 'choices' && request.method() === 'PUT') {
      const body = request.postDataJSON() as { ingredient: string; foodCode: string };
      const food = FOODS.find((f) => f.code === body.foodCode);
      if (!food) return route.fulfill(problem(400, 'invalid_input'));
      choices.set(keyOf(body.ingredient), food.code);
      return route.fulfill({ json: { ingredient: clean(body.ingredient), food: { code: food.code, name: food.name } } });
    }
    if (call === 'choices' && request.method() === 'DELETE') {
      choices.delete(keyOf(url.searchParams.get('ingredient') ?? ''));
      return route.fulfill({ status: 204 });
    }
    return route.fulfill(problem(400, 'unreadable_request'));
  });
  return { recipes, choices, state };
}

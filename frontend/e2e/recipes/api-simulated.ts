import { Page, Route } from '@playwright/test';

// In-browser simulation of `/api/recipes`, after the contract of
// docs/api-recipes.md (statuses, bodies, error codes), photos included (§ Photos of a recipe), and
// the reading of a recipe on a photo (§ Reading a recipe from a photo), whose answer the test sets.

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

/** A photo as the simulated API keeps it: the bytes sent, served back for both sizes. */
export interface PhotoStored {
  id: number;
  bytes: Buffer;
  type: string;
}

const PHOTOS_MAX = 10;
const PHOTO_BYTES_MAX = 5_242_880;

/** The part named `name` of a multipart/form-data body, or null. */
function multipartPart(body: Buffer, contentType: string, name: string): Buffer | null {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
  if (!boundary) return null;
  const delimiter = Buffer.from(`--${boundary[1] ?? boundary[2]}`);
  let start = body.indexOf(delimiter);
  while (start !== -1) {
    const next = body.indexOf(delimiter, start + delimiter.length);
    if (next === -1) return null;
    const part = body.subarray(start + delimiter.length + 2, next - 2); // after CRLF, before CRLF
    const headerEnd = part.indexOf('\r\n\r\n');
    const headers = part.subarray(0, headerEnd).toString('latin1');
    if (new RegExp(`name="${name}"`).test(headers)) return part.subarray(headerEnd + 4);
    start = next;
  }
  return null;
}

/** JPEG or PNG, recognised by its content (as the API does), else null. */
function imageType(bytes: Buffer): string | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  return null;
}

/** Width and height of a JPEG, read from its frame header (SOFn), or null. */
export function jpegSize(bytes: Buffer): { width: number; height: number } | null {
  let at = 2;
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    const length = bytes.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + length;
  }
  return null;
}

/** What the simulated reading answers: a draft (200), or an error status with its code. */
export type ReadingAnswer = { status: 200; json: unknown } | { status: 422 | 502 | 503; code: string };

/** A draft as the API reads it on a photo of a cookbook page. */
export const READ_DRAFT = {
  title: 'Tarte aux pommes',
  servings: 6,
  category: 'dessert',
  ingredients: [
    { quantity: 0.5, unit: 'kg', name: 'pommes' },
    { quantity: 200, unit: 'g', name: 'farine' },
    { quantity: null, unit: null, name: 'sel' },
  ],
  steps: [{ text: 'Éplucher et couper les pommes.' }, { text: 'Cuire 30 min à 180 °C.' }],
  tags: ['automne'],
};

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
  /** The photos of each recipe, cover first. */
  const photos = new Map<number, PhotoStored[]>();
  let nextPhoto = 1;
  /**
   * The answer of the next readings, told the reader asked (`?reader=`: `ollama` or `claude`); a test
   * may make it wait (a promise it settles). `readers`: the reader of each reading sent, in order.
   */
  const reading: { answer: (reader: string) => Promise<ReadingAnswer> | ReadingAnswer; readers: string[] } = {
    answer: () => ({ status: 200, json: READ_DRAFT }),
    readers: [],
  };
  /** The picture of each reading sent, in order. */
  const readingBodies: Buffer[] = [];
  /**
   * Creations (`POST /api/recipes`): the recipe each `Idempotency-Key` created (a key seen again answers
   * that recipe, nothing created); `keys`: the key of each POST, in order. A test may make the next answers
   * get lost: the recipe is created, the connection is cut before the answer (`answersToLose`).
   */
  const creation: { byKey: Map<string, number>; keys: (string | undefined)[]; answersToLose: number } = {
    byKey: new Map(),
    keys: [],
    answersToLose: 0,
  };
  const photosOf = (id: number) => photos.get(id) ?? [];
  const photoList = (id: number) => ({ photos: photosOf(id).map((p) => ({ id: p.id })) });
  const now = () => new Date().toISOString();
  const error = (route: Route, status: number, code: string, errors?: { field: string; code: string }[]) =>
    route.fulfill({
      status,
      contentType: PROBLEM_JSON,
      body: JSON.stringify({ type: 'about:blank', title: code, status, code, errors: errors?.map((e) => ({ ...e, message: e.code })) }),
    });

  await page.route('**/api/recipes**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    requests.push(`${method} ${path}`);
    if (path === '/api/recipes/readings') return readingRoute(route);
    const photoPath = /^\/api\/recipes\/([^/]+)\/photos(?:\/([^/]+)(\/cover)?)?$/.exec(path);
    if (photoPath) return photoRoute(route, photoPath[1], photoPath[2], !!photoPath[3]);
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
        .map(({ id, title, servings, category, tags, editedAt }) => ({
          id, title, servings, category, tags, editedAt, coverPhotoId: photosOf(id)[0]?.id ?? null,
        }));
      const items = all.slice(number * size, (number + 1) * size);
      return route.fulfill({ json: { items, page: number, size, totalItems: all.length, totalPages: Math.ceil(all.length / size) } });
    }
    if (path === '/api/recipes' && method === 'POST') {
      const key = (await request.headerValue('idempotency-key')) ?? undefined;
      creation.keys.push(key);
      const already = key !== undefined ? recipes.get(creation.byKey.get(key.toLowerCase()) ?? -1) : undefined;
      let recipe = already;
      if (!recipe) {
        const input = request.postDataJSON();
        recipe = { ...input, tags: cleanTags(input.tags), id: next++, version: 0, createdAt: now(), editedAt: now() } as Recipe;
        recipes.set(recipe.id, recipe);
        if (key !== undefined) creation.byKey.set(key.toLowerCase(), recipe.id);
      }
      if (creation.answersToLose > 0) {
        creation.answersToLose--;
        return route.abort('connectionreset');
      }
      return route.fulfill({ status: 201, json: { ...recipe, photos: photoList(recipe.id).photos }, headers: { Location: `/api/recipes/${recipe.id}` } });
    }
    const existing = raw !== undefined && id !== null ? recipes.get(id) : undefined;
    if (!existing) return error(route, 404, 'recipe_not_found');
    if (method === 'GET') return route.fulfill({ json: { ...existing, photos: photoList(existing.id).photos } });
    if (method === 'PUT') {
      const { title, servings, category, ingredients, steps, tags, version } = request.postDataJSON();
      if (version !== existing.version) return error(route, 409, 'stale_version');
      const edited = { ...existing, title, servings, category, ingredients, steps, tags: cleanTags(tags), version: version + 1, editedAt: now() };
      recipes.set(existing.id, edited);
      return route.fulfill({ json: { ...edited, photos: photoList(existing.id).photos } });
    }
    if (method === 'DELETE') {
      recipes.delete(existing.id);
      photos.delete(existing.id);
      return route.fulfill({ status: 204, body: '' });
    }
    return error(route, 400, 'unreadable_request');
  });

  /** `/api/recipes/{id}/photos[/{photoId}[/cover]]` */
  async function photoRoute(route: Route, rawRecipe: string, rawPhoto: string | undefined, cover: boolean) {
    const request = route.request();
    const method = request.method();
    const recipe = /^\d+$/.test(rawRecipe) ? recipes.get(Number(rawRecipe)) : undefined;
    if (!recipe) return error(route, 404, 'recipe_not_found');
    const list = photosOf(recipe.id);
    if (rawPhoto === undefined) {
      if (method !== 'POST') return error(route, 400, 'unreadable_request');
      const file = multipartPart(request.postDataBuffer() ?? Buffer.alloc(0), (await request.allHeaders())['content-type'] ?? '', 'file');
      if (!file || file.length === 0) return error(route, 400, 'invalid_input', [{ field: 'file', code: 'required' }]);
      if (file.length > PHOTO_BYTES_MAX) return error(route, 400, 'invalid_input', [{ field: 'file', code: 'too_long' }]);
      const type = imageType(file);
      if (!type) return error(route, 400, 'invalid_input', [{ field: 'file', code: 'format' }]);
      if (list.length >= PHOTOS_MAX) return error(route, 400, 'invalid_input', [{ field: 'photos', code: 'list_too_long' }]);
      photos.set(recipe.id, [...list, { id: nextPhoto++, bytes: Buffer.from(file), type }]);
      return route.fulfill({ status: 201, json: photoList(recipe.id) });
    }
    const photo = /^\d+$/.test(rawPhoto) ? list.find((p) => p.id === Number(rawPhoto)) : undefined;
    if (!photo) return error(route, 404, 'photo_not_found');
    if (cover && method === 'PUT') {
      photos.set(recipe.id, [photo, ...list.filter((p) => p !== photo)]);
      return route.fulfill({ json: photoList(recipe.id) });
    }
    if (cover) return error(route, 400, 'unreadable_request');
    if (method === 'GET') {
      const size = new URL(request.url()).searchParams.get('size') ?? 'full';
      if (size !== 'full' && size !== 'thumbnail') return error(route, 400, 'invalid_input', [{ field: 'size', code: 'format' }]);
      // the simulation serves the bytes sent for both sizes
      return route.fulfill({ body: photo.bytes, contentType: photo.type, headers: { 'Cache-Control': 'private, max-age=31536000, immutable' } });
    }
    if (method === 'DELETE') {
      photos.set(recipe.id, list.filter((p) => p !== photo));
      return route.fulfill({ json: photoList(recipe.id) });
    }
    return error(route, 400, 'unreadable_request');
  }

  /** `POST /api/recipes/readings?reader=`: the file is checked as a photo's, then the answer set by the test. */
  async function readingRoute(route: Route) {
    const request = route.request();
    if (request.method() !== 'POST') return error(route, 400, 'unreadable_request');
    const file = multipartPart(request.postDataBuffer() ?? Buffer.alloc(0), (await request.allHeaders())['content-type'] ?? '', 'file');
    if (!file || file.length === 0) return error(route, 400, 'invalid_input', [{ field: 'file', code: 'required' }]);
    if (file.length > PHOTO_BYTES_MAX) return error(route, 400, 'invalid_input', [{ field: 'file', code: 'too_long' }]);
    if (!imageType(file)) return error(route, 400, 'invalid_input', [{ field: 'file', code: 'format' }]);
    // the API's default reader is Ollama; an unknown one is refused before the file is read
    const reader = new URL(request.url()).searchParams.get('reader') ?? 'ollama';
    if (reader !== 'ollama' && reader !== 'claude') return error(route, 400, 'invalid_input', [{ field: 'reader', code: 'format' }]);
    reading.readers.push(reader);
    readingBodies.push(file);
    const answer = await reading.answer(reader);
    // the page may have stopped waiting (« Annuler »): the route is then already gone
    if (answer.status === 200) return route.fulfill({ json: answer.json }).catch(() => undefined);
    return error(route, answer.status, answer.code).catch(() => undefined);
  }

  return { recipes, requests, photos, reading, readingBodies, creation };
}

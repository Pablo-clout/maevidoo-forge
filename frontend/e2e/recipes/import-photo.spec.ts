import { Page, expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { READ_DRAFT, ReadingAnswer, simulateApi } from './api-simulated';

const at = new Date().toISOString();
const crepes = {
  id: 1, title: 'Crêpes', servings: 4, category: 'dessert', tags: [], version: 0, createdAt: at, editedAt: at,
  ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }], steps: [{ text: 'Mélanger.' }],
};

/** A photo of a cookbook page as a phone gives it: a PNG drawn by the browser itself. */
async function pagePhoto(page: Page): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 3200;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#f4ecd8';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#333';
    for (let y = 300; y < 3000; y += 120) context.fillRect(200, y, 2000, 30);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return { name: 'IMG_2041.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

/** An answer the test gives when it chooses (the reading takes a while). */
function later() {
  let give!: (answer: ReadingAnswer) => void;
  const answer = new Promise<ReadingAnswer>((ok) => (give = ok));
  return { answer: () => answer, give: (a: ReadingAnswer) => give(a) };
}

/** Presses `name` and picks `file` in the phone's picker. */
async function importWith(page: Page, name: string, file: { name: string; mimeType: string; buffer: Buffer }) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name, exact: true }).click();
  await (await chooser).setFiles(file);
}

// import-photo/T02 AC-1, AC-2, AC-3: list → photo → form filled → Enregistrer → the recipe's card
test('a recipe imported from a photo: the form is filled, checked, saved as typed', async ({ page }) => {
  const api = await simulateApi(page, [crepes]);
  await page.goto('/recipes');
  await expect(page.getByRole('link', { name: 'Crêpes' })).toBeVisible();
  const reading = later();
  api.reading.answer = reading.answer;

  // the picker opens on the list; « Nouvelle recette » opens and reads the picture
  await importWith(page, fr.list.import, await pagePhoto(page));
  await expect(page).toHaveURL(/\/recipes\/new$/);
  await expect(page.getByRole('status').filter({ hasText: fr.form.import.reading })).toBeVisible();
  await expect(page.getByRole('button', { name: fr.form.import.action })).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('form')).toHaveAttribute('inert', '');
  await expect.poll(() => api.requests.filter((r) => r === 'POST /api/recipes/readings').length).toBe(1);

  reading.give({ status: 200, json: READ_DRAFT });
  const title = page.getByLabel(fr.form.title, { exact: true });
  await expect(title).toHaveValue('Tarte aux pommes');
  await expect(title).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: fr.form.import.read })).toBeVisible();
  await expect(page.getByLabel(fr.form.servings)).toHaveValue('6');
  await expect(page.getByLabel(fr.form.quantity).first()).toHaveValue('0,5');
  await expect(page.getByLabel(fr.form.name, { exact: true })).toHaveCount(3);

  // corrected, then saved as usual
  await title.fill('Tarte aux pommes de mamie');
  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tarte aux pommes de mamie');
  await expect(page).toHaveURL(/\/recipes\/2$/);
  const saved = api.recipes.get(2)!;
  expect(saved.ingredients).toEqual([
    { quantity: 0.5, unit: 'kg', name: 'pommes' },
    { quantity: 200, unit: 'g', name: 'farine' },
    { quantity: null, unit: null, name: 'sel' },
  ]);
  expect(saved.servings).toBe(6);
  expect(saved.category).toBe('dessert');
  expect(saved.tags).toEqual(['automne']);
});

// import-photo/T03 AC-8: Ollama fails → « Lire avec Claude à la place ? » → Claude reads the same picture
test('Ollama fails: Claude is offered, reads the same picture, the form is filled as usual', async ({ page }) => {
  const api = await simulateApi(page, []);
  api.reading.answer = (reader) => (reader === 'claude' ? { status: 200, json: READ_DRAFT } : { status: 502, code: 'reading_failed' });
  await page.goto('/recipes/new');
  const title = page.getByLabel(fr.form.title, { exact: true });
  await importWith(page, fr.form.import.action, await pagePhoto(page));

  const offer = page.getByRole('alert');
  await expect(offer).toContainText(fr.form.import.failure.failed);
  await expect(offer).toContainText(fr.form.import.claude.question);
  await expect(offer).toContainText(fr.form.import.claude.notice);
  expect(api.reading.readers).toEqual(['ollama']);
  await expect(title).toHaveValue('');

  await offer.getByRole('button', { name: fr.form.import.claude.accept, exact: true }).click();
  await expect(title).toHaveValue('Tarte aux pommes');
  await expect(title).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: fr.form.import.read })).toBeVisible();
  expect(api.reading.readers).toEqual(['ollama', 'claude']);
  // the same picture, as already redrawn: the same bytes sent twice
  const bodies = api.readingBodies;
  expect(bodies).toHaveLength(2);
  expect(bodies[1].equals(bodies[0])).toBe(true);
});

test('Ollama fails, « Non »: nothing is sent to Claude, the form stays as typed; a failure of Claude asks nothing more', async ({ page }) => {
  const api = await simulateApi(page, []);
  api.reading.answer = (reader) => (reader === 'claude' ? { status: 503, code: 'reading_unavailable' } : { status: 422, code: 'no_recipe_found' });
  await page.goto('/recipes/new');
  const photo = await pagePhoto(page);
  await importWith(page, fr.form.import.action, photo);
  const offer = page.getByRole('alert');
  await offer.getByRole('button', { name: fr.form.import.claude.declineName }).click();
  await expect(offer).not.toContainText(fr.form.import.claude.question);
  await expect(offer).toContainText(fr.form.import.failure.noRecipe);
  await expect(page.getByRole('button', { name: fr.form.import.action })).toBeFocused();
  expect(api.reading.readers).toEqual(['ollama']);

  // again, Claude accepted this time, but not configured: the usual text, no new question
  await importWith(page, fr.form.import.action, photo);
  await offer.getByRole('button', { name: fr.form.import.claude.accept, exact: true }).click();
  await expect(offer).toContainText(fr.form.import.failure.unavailable);
  await expect(offer).not.toContainText(fr.form.import.claude.question);
  await expect(page.getByRole('button', { name: fr.form.import.claude.accept, exact: true })).toHaveCount(0);
  expect(api.reading.readers).toEqual(['ollama', 'ollama', 'claude']);
});

// import-photo/T03 AC-8: the question at 390 and 320 px — nothing cut, buttons of 48 px at least
for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const) {
  test.describe(`the Claude question at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: 1 });

    test('fits the screen; its two buttons at least 48 px high, side by side or each on its full row', async ({ page }) => {
      const api = await simulateApi(page, []);
      api.reading.answer = () => ({ status: 502, code: 'reading_failed' });
      await page.goto('/recipes/new');
      await importWith(page, fr.form.import.action, await pagePhoto(page));
      const offer = page.getByRole('alert');
      const accept = offer.getByRole('button', { name: fr.form.import.claude.accept, exact: true });
      const decline = offer.getByRole('button', { name: fr.form.import.claude.declineName });
      await expect(accept).toBeVisible();
      await page.getByRole('button', { name: fr.form.import.action }).blur();
      const evidence = process.env['EVIDENCE'];
      if (evidence) await page.screenshot({ path: `${evidence}/${width}x${height}-claude-offer.png` });
      for (const b of [accept, decline]) {
        const box = (await b.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(48);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      const [a, d] = [(await accept.boundingBox())!, (await decline.boundingBox())!];
      // side by side while both fit; at 320 px each fills its own row
      if (a.y === d.y) expect(a.x + a.width).toBeLessThan(d.x);
      else expect([d.y >= a.y + a.height, Math.round(a.width), Math.round(a.x)]).toEqual([true, Math.round(d.width), Math.round(d.x)]);
      if (width >= 390) expect(a.y).toBe(d.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  });
}

// import-photo/T02 AC-5, AC-6, AC-2 (« Annuler »): a typing is never lost
test('importing over a typing asks first; a failure or « Annuler » keeps the form as it was', async ({ page }) => {
  const api = await simulateApi(page, []);
  await page.goto('/recipes/new');
  const title = page.getByLabel(fr.form.title, { exact: true });
  await title.fill('Ma tarte');
  const photo = await pagePhoto(page);

  // « Garder ma saisie »: no picker, nothing sent
  await page.getByRole('button', { name: fr.form.import.action }).click();
  const replace = page.getByRole('dialog', { name: fr.form.import.replace.title });
  await expect(replace.getByRole('button', { name: fr.form.import.replace.keep })).toBeFocused();
  await replace.getByRole('button', { name: fr.form.import.replace.keep }).click();
  await expect(replace).toBeHidden();

  // « Remplacer » opens the picker; no recipe found on the photo → said, the typing kept
  api.reading.answer = () => ({ status: 422, code: 'no_recipe_found' });
  await page.getByRole('button', { name: fr.form.import.action }).click();
  const chooser = page.waitForEvent('filechooser');
  await replace.getByRole('button', { name: fr.form.import.replace.confirm }).click();
  await (await chooser).setFiles(photo);
  await expect(page.getByRole('alert').filter({ hasText: fr.form.import.failure.noRecipe })).toBeVisible();
  await expect(title).toHaveValue('Ma tarte');
  await expect(page.getByRole('button', { name: fr.form.import.action })).toBeFocused();

  // not configured on the server (503)
  api.reading.answer = () => ({ status: 503, code: 'reading_unavailable' });
  await page.getByRole('button', { name: fr.form.import.action }).click();
  const chooser2 = page.waitForEvent('filechooser');
  await replace.getByRole('button', { name: fr.form.import.replace.confirm }).click();
  await (await chooser2).setFiles(photo);
  // review F1w: Ollama's « not configured » is said as the reading on the PC, since Claude is offered
  const notConfigured = page.getByRole('alert').filter({ hasText: fr.form.import.failure.ollamaUnavailable });
  await expect(notConfigured).toBeVisible();
  await expect(notConfigured).toContainText(fr.form.import.claude.question);
  await expect(notConfigured).not.toContainText(fr.form.import.failure.unavailable);

  // not an image: refused before sending
  const sent = api.requests.length;
  await page.getByRole('button', { name: fr.form.import.action }).click();
  const chooser3 = page.waitForEvent('filechooser');
  await replace.getByRole('button', { name: fr.form.import.replace.confirm }).click();
  await (await chooser3).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('pas une image') });
  await expect(page.getByRole('alert').filter({ hasText: fr.form.import.failure.format })).toBeVisible();
  expect(api.requests.slice(sent).filter((r) => r.startsWith('POST'))).toEqual([]);

  // « Annuler » while reading: the wait stops, the form stays as it was
  const reading = later();
  api.reading.answer = reading.answer;
  await page.getByRole('button', { name: fr.form.import.action }).click();
  const chooser4 = page.waitForEvent('filechooser');
  await replace.getByRole('button', { name: fr.form.import.replace.confirm }).click();
  await (await chooser4).setFiles(photo);
  await page.getByRole('button', { name: fr.form.import.cancelName }).click();
  await expect(page.getByRole('status').filter({ hasText: fr.form.import.reading })).toBeHidden();
  await expect(page.getByRole('button', { name: fr.form.import.action })).toBeFocused();
  reading.give({ status: 200, json: { title: 'Autre', servings: null, category: null, ingredients: [], steps: [], tags: [] } });
  await expect(title).toHaveValue('Ma tarte');
  await expect(title).toBeEditable();
});

// review F1f: while reading, the bar is seen and announced unavailable; the reading's own cancel is distinct
for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const) {
  test.describe(`reading at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: 1 });

    test('« Enregistrer » and « Annuler » unavailable (greyed, aria-disabled, ignored); « Annuler la lecture » apart', async ({ page }) => {
      const api = await simulateApi(page, []);
      const reading = later();
      api.reading.answer = reading.answer;
      await page.goto('/recipes/new');
      await importWith(page, fr.form.import.action, await pagePhoto(page));
      await expect(page.getByRole('status').filter({ hasText: fr.form.import.reading })).toBeVisible();
      const save = page.getByRole('button', { name: fr.form.save, exact: true });
      const leave = page.getByRole('button', { name: fr.form.cancel, exact: true });
      const stop = page.getByRole('button', { name: fr.form.import.cancelName });
      for (const b of [save, leave]) {
        await expect(b).toBeVisible();
        await expect(b).toHaveAttribute('aria-disabled', 'true');
        expect(await b.evaluate((e) => getComputedStyle(e).filter)).toContain('grayscale');
      }
      await expect(stop).toHaveText(fr.form.import.cancel);
      await expect(stop).not.toHaveAttribute('aria-disabled', 'true');
      await page.getByRole('button', { name: fr.form.import.action }).blur();
      const evidence = process.env['EVIDENCE'];
      if (evidence) await page.screenshot({ path: `${evidence}/${width}x${height}-mend-reading.png` });
      // pressed anyway: nothing saved, the screen not left
      await save.click({ force: true });
      await leave.click({ force: true });
      await expect(page).toHaveURL(/\/recipes\/new$/);
      expect(api.requests.filter((r) => r.startsWith('POST /api/recipes') && !r.includes('readings'))).toEqual([]);
      reading.give({ status: 200, json: READ_DRAFT });
      await expect(save).not.toHaveAttribute('aria-disabled', 'true');
      await expect(leave).not.toHaveAttribute('aria-disabled', 'true');
    });
  });
}

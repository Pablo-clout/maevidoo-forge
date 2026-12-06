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
  await expect(page.getByRole('alert').filter({ hasText: fr.form.import.failure.unavailable })).toBeVisible();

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

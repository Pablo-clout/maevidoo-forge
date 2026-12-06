import { readFileSync, writeFileSync } from 'node:fs';
import { Page, expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { jpegSize, simulateApi } from './api-simulated';

const t = (text: string, params: Record<string, string | number> = {}) =>
  text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params[name] ?? ''));

const at = new Date().toISOString();
const crepes = {
  id: 1, title: 'Crêpes', servings: 4, category: 'dessert', tags: [], version: 0, createdAt: at, editedAt: at,
  ingredients: [{ quantity: 250, unit: 'g', name: 'farine' }], steps: [{ text: 'Mélanger.' }],
};
const salade = { ...crepes, id: 2, title: 'Salade', category: 'starter' };

/** A picture as a phone gives it: a PNG of `width` × `height`, drawn by the browser itself. */
async function picture(page: Page, width: number, height: number, colour: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    ({ width, height, colour }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d')!;
      context.fillStyle = colour;
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#fff';
      context.fillRect(width / 4, height / 4, width / 2, height / 2);
      return canvas.toDataURL('image/png').split(',')[1];
    },
    { width, height, colour },
  );
  return Buffer.from(base64, 'base64');
}

/** Presses « Add a photo » and picks `file` in the phone's picker. */
async function addPhoto(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: fr.detail.photos.add }).click();
  await (await chooser).setFiles(file);
}

// photos/T02 AC-7: card → add a photo → it is the cover → a 2nd one made the cover → one deleted → the list shows the thumbnail.
test('photos of a recipe: add, make the cover, delete; the list shows the cover', async ({ page }) => {
  const api = await simulateApi(page, [crepes, salade]);
  await page.goto('/recipes/1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes');
  await expect(page.getByRole('heading', { name: fr.detail.photos.title })).toBeVisible();
  await expect(page.locator('img')).toHaveCount(0);

  // A first photo: landscape, 2400 × 1800 — sent as a JPEG of 1600 × 1200; it becomes the cover
  await addPhoto(page, { name: 'IMG_0001.png', mimeType: 'image/png', buffer: await picture(page, 2400, 1800, '#c0392b') });
  await expect(page.getByRole('status').filter({ hasText: fr.detail.photos.added })).toBeVisible();
  const first = page.getByRole('button', { name: t(fr.detail.photos.openCover, { number: 1, total: 1 }) });
  await expect(first).toBeVisible();
  const cover = page.getByRole('img', { name: t(fr.detail.photos.alt, { title: 'Crêpes' }) });
  await expect(cover).toBeVisible();
  await expect(cover).toHaveAttribute('src', '/api/recipes/1/photos/1?size=full');
  expect(await cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1600);
  const sent = api.photos.get(1)![0];
  expect(sent.type).toBe('image/jpeg');
  expect(jpegSize(sent.bytes)).toEqual({ width: 1600, height: 1200 });

  // A second one, portrait 1000 × 3000 → 533 × 1600, last in the order
  await addPhoto(page, { name: 'IMG_0002.png', mimeType: 'image/png', buffer: await picture(page, 1000, 3000, '#2471a3') });
  const second = page.getByRole('button', { name: t(fr.detail.photos.open, { number: 2, total: 2 }) });
  await expect(second).toBeVisible();
  expect(jpegSize(api.photos.get(1)![1].bytes)).toEqual({ width: 533, height: 1600 });

  // Open it large and make it the cover
  await second.click();
  const viewer = page.getByRole('dialog', { name: t(fr.detail.photos.open, { number: 2, total: 2 }) });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole('button', { name: fr.detail.photos.close })).toBeFocused();
  await viewer.getByRole('button', { name: fr.detail.photos.cover }).click();
  await expect(viewer).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: fr.detail.photos.covered })).toBeVisible();
  await expect(cover).toHaveAttribute('src', '/api/recipes/1/photos/2?size=full');
  await expect(page.getByRole('button', { name: t(fr.detail.photos.openCover, { number: 1, total: 2 }) })).toBeFocused();

  // Delete the former cover, now second — with the keyboard
  await page.getByRole('button', { name: t(fr.detail.photos.open, { number: 2, total: 2 }) }).focus();
  await page.keyboard.press('Enter');
  const viewer2 = page.getByRole('dialog', { name: t(fr.detail.photos.open, { number: 2, total: 2 }) });
  await expect(viewer2.getByRole('button', { name: fr.detail.photos.cover })).toBeVisible();
  await viewer2.getByRole('button', { name: fr.detail.photos.delete }).click();
  const confirmation = page.getByRole('dialog', { name: fr.detail.photos.confirm.title });
  await expect(confirmation.getByRole('button', { name: fr.detail.photos.confirm.cancel })).toBeFocused();
  await confirmation.getByRole('button', { name: fr.detail.photos.confirm.confirm }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: fr.detail.photos.deleted })).toBeVisible();
  await expect(page.locator('ul.photos li')).toHaveCount(1);
  // the photo that took its place is gone too, so the focus is on the one before
  await expect(page.getByRole('button', { name: t(fr.detail.photos.openCover, { number: 1, total: 1 }) })).toBeFocused();
  expect(api.photos.get(1)!.map((p) => p.id)).toEqual([2]);
  expect(api.requests).toContain('PUT /api/recipes/1/photos/2/cover');
  expect(api.requests).toContain('DELETE /api/recipes/1/photos/1');

  // The list: the cover's thumbnail on its card; the card without a photo keeps the title aligned
  await page.getByRole('link', { name: fr.common.myRecipes }).click();
  const cards = page.locator('.recipes').getByRole('listitem');
  await expect(cards).toHaveText([/Crêpes/, /Salade/]);
  const thumbnail = cards.first().locator('img');
  await expect(thumbnail).toHaveAttribute('src', '/api/recipes/1/photos/2?size=thumbnail');
  await expect(thumbnail).toHaveAttribute('loading', 'lazy');
  await expect.poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(cards.nth(1).locator('img')).toHaveCount(0);
  const titleLeft = (n: number) => cards.nth(n).locator('.recipe__title').evaluate((e) => e.getBoundingClientRect().left);
  expect(await titleLeft(0)).toBe(await titleLeft(1));
});

// photos/T02 AC-4 in a real browser: refused before sending, refused by the server, then the network
test('a picture that cannot be sent says why, and nothing else is lost', async ({ page }) => {
  const api = await simulateApi(page, [crepes]);
  await page.goto('/recipes/1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes');

  // not an image: refused before sending
  await addPhoto(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('pas une image') });
  await expect(page.getByRole('alert').filter({ hasText: fr.detail.photos.failure.format })).toBeVisible();
  // an image the browser cannot decode
  await addPhoto(page, { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not really a jpeg') });
  await expect(page.getByRole('alert').filter({ hasText: fr.detail.photos.failure.unreadable })).toBeVisible();
  expect(api.requests.filter((r) => r.startsWith('POST'))).toEqual([]);

  // the server cannot be reached: « Retry » sends the same picture again once it can
  const png = { name: 'IMG_0003.png', mimeType: 'image/png', buffer: await picture(page, 800, 600, '#1e8449') };
  await page.route('**/api/recipes/1/photos', (route) => route.abort('internetdisconnected'));
  await addPhoto(page, png);
  await expect(page.getByRole('alert').filter({ hasText: fr.detail.photos.failure.sendNetwork })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes');
  await page.unroute('**/api/recipes/1/photos');
  await page.getByRole('button', { name: fr.common.retry }).click();
  await expect(page.getByRole('button', { name: t(fr.detail.photos.openCover, { number: 1, total: 1 }) })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(jpegSize(api.photos.get(1)![0].bytes)).toEqual({ width: 800, height: 600 });

  // photos/T02 mend: the photo is saved but its answer is lost — the card reads it back, nothing is sent twice
  await page.route('**/api/recipes/1/photos', async (route) => {
    const saved = api.photos.get(1)!;
    api.photos.set(1, [...saved, { id: 99, bytes: saved[0].bytes, type: 'image/jpeg' }]);
    await route.abort('connectionreset');
  });
  await addPhoto(page, png);
  await expect(page.getByRole('button', { name: t(fr.detail.photos.open, { number: 2, total: 2 }) })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: fr.detail.photos.added })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: fr.common.retry })).toHaveCount(0);
  expect(api.photos.get(1)!.map((p) => p.id)).toEqual([1, 99]);
});

// recipes/T04 mend: after a send whose outcome stayed unknown, the same file picked again acts as
// « Retry » (looks first, no duplicate); another picture is sent.
test('after a send of unknown outcome, the same file picked again is not sent twice; another one is sent', async ({ page }) => {
  const api = await simulateApi(page, [crepes]);
  await page.goto('/recipes/1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes');

  // a file on the phone, picked twice from its gallery (same name, size and date each time)
  const path = test.info().outputPath('IMG_0004.png');
  writeFileSync(path, await picture(page, 800, 600, '#2471a3'));
  const pick = async (file: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: fr.detail.photos.add }).click();
    await (await chooser).setFiles(file);
  };

  // saved, but its answer is lost and the card cannot be read again
  let lose = true;
  await page.route('**/api/recipes/1/photos', async (route) => {
    if (!lose || route.request().method() !== 'POST') return route.fallback();
    const saved = api.photos.get(1) ?? [];
    api.photos.set(1, [...saved, { id: 50, bytes: readFileSync(path), type: 'image/jpeg' }]);
    await page.route('**/api/recipes/1', (read) => read.abort('internetdisconnected'));
    await route.abort('connectionreset');
  });
  await pick(path);
  await expect(page.getByRole('alert').filter({ hasText: fr.detail.photos.failure.sendNetwork })).toBeVisible();
  lose = false;
  await page.unroute('**/api/recipes/1');

  // the same file again: the card looks, finds it saved, sends nothing
  await pick(path);
  await expect(page.getByRole('status').filter({ hasText: fr.detail.photos.added })).toBeVisible();
  await expect(page.getByRole('button', { name: t(fr.detail.photos.openCover, { number: 1, total: 1 }) })).toBeVisible();
  expect(api.photos.get(1)!.map((p) => p.id)).toEqual([50]);
  expect(api.requests.filter((r) => r.startsWith('POST'))).toEqual([]);

  // another picture is sent
  await addPhoto(page, { name: 'IMG_0005.png', mimeType: 'image/png', buffer: await picture(page, 600, 800, '#7d3c98') });
  await expect(page.getByRole('button', { name: t(fr.detail.photos.open, { number: 2, total: 2 }) })).toBeVisible();
  expect(api.photos.get(1)).toHaveLength(2);
});

import { Page, expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { recipe, simulateApi } from './api-simulated';

// AC-7: mobile first — nothing sideways from 320 to 1280 px, values in large text, 48 px targets,
// with the longest ingredient names the API takes (120 characters) and the picker open.
const LONG_NAME = 'farine de blé complète bio moulue sur meule de pierre, tamisée deux fois, du moulin de la vallée — '.padEnd(120, 'x');

/** Nothing sideways: the page is never wider than the screen. */
async function expectNoOverflow(page: Page): Promise<void> {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
}

for (const width of [320, 390, 1280]) {
  test(`AC-7 at ${width} px: values, ingredients and the picker fit, read at arm's length`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await simulateApi(page, [
      recipe({
        title: 'Une recette au titre très long pour voir comment il passe à la ligne sur un petit écran',
        ingredients: [...recipe().ingredients, { quantity: 1_000_000, unit: 'g', name: LONG_NAME }],
      }),
    ]);
    await page.goto('/nutrition/1');
    await expect(page.locator('dl.values .value')).toHaveCount(8);
    await expectNoOverflow(page);

    const sizes = await page.evaluate(() => ({
      value: parseFloat(getComputedStyle(document.querySelector('dl.values dd')!).fontSize),
      body: parseFloat(getComputedStyle(document.body).fontSize),
    }));
    expect(sizes.value).toBeGreaterThanOrEqual(sizes.body * 1.5);
    for (const button of await page.locator('.toggle button, ul.ingredients button').all()) {
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    await expect(page.locator('ul.ingredients li').last()).toContainText(LONG_NAME);

    await page.locator('ul.ingredients li').last().getByRole('button').click();
    const picker = page.getByRole('dialog');
    await expect(picker).toBeVisible();
    await expect(picker.getByRole('searchbox')).toHaveValue(LONG_NAME.slice(0, 100).trim());
    await expectNoOverflow(page);
    const close = (await picker.getByRole('button', { name: fr.nutrition.picker.close }).boundingBox())!;
    expect(close.y + close.height).toBeLessThanOrEqual(800);
    await picker.getByRole('searchbox').fill('farine');
    await expect(picker.getByRole('button', { name: 'Farine de seigle' })).toBeVisible();
    await expectNoOverflow(page);
  });
}

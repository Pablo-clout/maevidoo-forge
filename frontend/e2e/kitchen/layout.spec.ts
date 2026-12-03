import { Page, expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { recipe, simulateApi, simulateWakeLock } from './api-simulated';

// AC-7: read at arm's length on a phone — large step text, 56 px buttons, nothing overflows from
// 320 to 1280 px, even with a 2000-character step. With EVIDENCE=<folder>, the screens are also
// captured there (360×740 and 1280×800).
const EVIDENCE = process.env['EVIDENCE'];

const LONG_STEP = Array.from({ length: 40 }, (_, i) => `Phrase ${i + 1} de l'étape longue, à lire de loin.`)
  .join(' ')
  .padEnd(2000, ' x')
  .slice(0, 2000);

async function capture(page: Page, name: string): Promise<void> {
  if (!EVIDENCE) return;
  const { width, height } = page.viewportSize()!;
  await page.screenshot({ path: `${EVIDENCE}/${name}-${width}x${height}.png` });
}

/** Nothing sideways: the page is never wider than the screen. */
async function expectNoOverflow(page: Page): Promise<void> {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
}

/** The bottom buttons are inside the screen, at least 56 px high. */
async function expectBarButtons(page: Page): Promise<void> {
  const height = page.viewportSize()!.height;
  for (const button of await page.locator('ui-bar-actions button').all()) {
    const box = (await button.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(56);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(box.y).toBeGreaterThan(height / 2); // within reach of the thumb
  }
}

/** "Quit" and "Ingredients" stay at the top of the screen, whatever the scroll of the step. */
async function expectTopBar(page: Page): Promise<void> {
  for (const name of [fr.cook.quit, fr.cook.ingredients]) {
    const control = page.locator('.top').getByRole(name === fr.cook.quit ? 'link' : 'button', { name });
    const box = (await control.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height / 2);
  }
}

/** Previous and Next share one row. */
async function expectOneRow(page: Page): Promise<void> {
  const boxes = await Promise.all((await page.locator('ui-bar-actions button').all()).map((b) => b.boundingBox()));
  expect(new Set(boxes.map((b) => Math.round(b!.y))).size).toBe(1);
}

/** Scrolls the step to its end (only the step scrolls). */
async function scrollStepToEnd(page: Page): Promise<void> {
  await page.locator('.scroller').evaluate((e) => (e.scrollTop = e.scrollHeight));
  const scrolled = await page.locator('.scroller').evaluate((e) => e.scrollTop);
  expect(scrolled).toBeGreaterThan(0);
}

for (const viewport of [
  { width: 320, height: 568 },
  { width: 360, height: 568 },
]) {
  test(`AC-7, AC-8 at ${viewport.width}×${viewport.height}: a long step scrolls between two bars that stay in view`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await simulateWakeLock(page, 'granted');
    await simulateApi(page, [recipe({ steps: [{ text: 'Court.' }, { text: LONG_STEP }, { text: 'Servir.' }] })]);
    await page.goto('/cook/1?step=2');
    await expect(page.locator('.step-text')).toHaveText(LONG_STEP);
    await expectNoOverflow(page);
    await expectTopBar(page);
    await expectBarButtons(page);
    await expectOneRow(page);
    await capture(page, 'step-long');
    await scrollStepToEnd(page);
    await expectTopBar(page);
    await expectBarButtons(page);
    await capture(page, 'step-long-end');
  });
}

for (const viewport of [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
]) {
  test(`AC-7 at ${viewport.width}×${viewport.height}: ingredients, short step, long step, panel`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await simulateWakeLock(page, 'granted');
    await simulateApi(page, [
      recipe({
        steps: [{ text: 'Mélanger la farine et le sel.' }, { text: LONG_STEP }, { text: 'Servir.' }],
      }),
    ]);

    await page.goto('/cook/1');
    await expect(page.getByRole('listitem').first()).toBeVisible();
    await expectNoOverflow(page);
    expect((await page.getByRole('button', { name: fr.cook.next }).boundingBox())!.width).toBeLessThanOrEqual(480);
    await expectBarButtons(page);
    await capture(page, 'ingredients');

    await page.goto('/cook/1?step=1');
    await expect(page.locator('.step-text')).toHaveText('Mélanger la farine et le sel.');
    const sizes = await page.evaluate(() => ({
      step: parseFloat(getComputedStyle(document.querySelector('.step-text')!).fontSize),
      body: parseFloat(getComputedStyle(document.body).fontSize),
    }));
    expect(sizes.step).toBeGreaterThanOrEqual(sizes.body * 1.4);
    await expectNoOverflow(page);
    await expectBarButtons(page);
    await capture(page, 'step-short');

    await page.goto('/cook/1?step=2');
    await expect(page.locator('.step-text')).toHaveText(LONG_STEP);
    await expectNoOverflow(page);
    await expectBarButtons(page); // the text scrolls, the buttons stay in view
    await capture(page, 'step-long');
    await scrollStepToEnd(page);
    await expectTopBar(page);
    await expectBarButtons(page);
    await expectOneRow(page);
    await capture(page, 'step-long-scrolled');

    await page.getByRole('button', { name: fr.cook.ingredients }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoOverflow(page);
    const close = (await page.getByRole('dialog').getByRole('button', { name: fr.cook.closeIngredients }).boundingBox())!;
    expect(close.y + close.height).toBeLessThanOrEqual(viewport.height);
    await capture(page, 'panel');
  });
}

test('AC-7: nothing overflows from 320 to 1280 px with a 2000-character step', async ({ page }) => {
  await simulateWakeLock(page, 'absent');
  await simulateApi(page, [
    recipe({
      title: 'Une recette au titre très long pour voir comment il passe à la ligne',
      steps: [{ text: LONG_STEP }],
    }),
  ]);
  for (const width of [320, 400, 600, 800, 1024, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('/cook/1?step=1');
    await expect(page.locator('.step-text')).toHaveText(LONG_STEP);
    await expectNoOverflow(page);
    await expectBarButtons(page);
    await scrollStepToEnd(page);
    await expectBarButtons(page);
    await expect(page.getByRole('link', { name: fr.cook.quit })).toBeInViewport();
  }
});

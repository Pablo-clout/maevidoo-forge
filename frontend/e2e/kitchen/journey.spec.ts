import { expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { recipe, simulateApi, simulateWakeLock } from './api-simulated';

// The kitchen mode at 360 px: from the recipe card to the last step and back.
const servingsText = (n: number) => (n < 2 ? fr.common.servings.one : fr.common.servings.other).replace('{{number}}', String(n));
const stepLabel = (n: number, total: number) => fr.cook.step.replace('{{number}}', String(n)).replace('{{total}}', String(total));
/** A finger (or a pen, or a mouse) moving across the step from right to left, as the browser reports it. */
async function swipeLeft(page: import('@playwright/test').Page, pointerType: 'touch' | 'pen' | 'mouse'): Promise<void> {
  const area = page.locator('.swipe');
  const box = (await area.boundingBox())!;
  const at = (x: number, y: number) => ({ pointerId: 1, isPrimary: true, pointerType, clientX: x, clientY: y, bubbles: true });
  await area.dispatchEvent('pointerdown', at(box.x + box.width - 30, box.y + 120));
  await area.dispatchEvent('pointerup', at(box.x + 30, box.y + 130));
}
/**
 * A person's next gesture, later than the 400 ms in which a second tap or swipe counts as the same
 * one (kitchen/T02 AC-1): the page's clock jumps instead of the test waiting.
 */
const later = (page: import('@playwright/test').Page) => page.clock.fastForward(400);
const wakeLocks = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { __wakeLocks: { requests: number; releases: number } }).__wakeLocks);

test('card → cook → ingredients, servings, steps, panel, keys, swipe → finish', async ({ page }) => {
  await page.clock.install();
  await simulateWakeLock(page, 'granted');
  await simulateApi(page, [recipe()]);

  // AC-1: "Cook" is the card's main action
  await page.goto('/recipes/1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
  await page.getByRole('link', { name: fr.detail.cook }).click();
  await expect(page).toHaveURL(/\/cook\/1$/);

  // AC-2: the ingredients screen first
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle('Crêpes de la Chandeleur');
  await expect(page.getByRole('heading', { level: 2, name: fr.cook.ingredients })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveText(['250 g farine', '0,5 l lait', '3 œufs', 'sel']);
  await expect(page.getByRole('button', { name: fr.cook.previous })).toHaveCount(0);
  expect((await wakeLocks(page)).requests).toBe(1); // AC-5

  // AC-11: servings + / −, in the address, announced
  const servings = page.getByRole('group', { name: fr.cook.servings.label });
  await servings.getByRole('button', { name: fr.cook.servings.more }).click();
  await servings.getByRole('button', { name: fr.cook.servings.more }).click();
  await expect(page).toHaveURL(/\/cook\/1\?servings=6$/);
  await expect(servings.locator('output')).toHaveText(servingsText(6));
  await expect(page.getByRole('listitem')).toHaveText(['375 g farine', '0,75 l lait', '4,5 œufs', 'sel']);

  // AC-2, AC-3: one step per screen, Next
  await page.getByRole('button', { name: fr.cook.next }).click();
  await expect(page).toHaveURL(/step=1/);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(1, 3));
  await expect(page.getByText('Mélanger la farine et le sel.')).toBeVisible();
  await expect(page).toHaveTitle('Crêpes de la Chandeleur'); // AC-9: kept after a change of step

  // AC-6: a reload keeps the place and the servings
  await page.reload();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(1, 3));
  await expect(page).toHaveURL(/servings=6/);
  await expect(page).toHaveTitle('Crêpes de la Chandeleur');

  // AC-3: the → key, then a swipe to the left
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(2, 3));
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(1, 3));
  // kitchen/T02 AC-4: dragging the mouse selects the text and stays on the step; a finger swipes
  const box = (await page.locator('.swipe').boundingBox())!;
  await page.mouse.move(box.x + box.width - 30, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 30, box.y + 130, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(1, 3));
  await swipeLeft(page, 'mouse');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(1, 3));
  await later(page);
  await swipeLeft(page, 'touch');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(2, 3));
  // kitchen/T02 AC-3: the browser keeps the vertical scroll and the two-finger zoom for itself
  await expect(page.locator('.swipe')).toHaveCSS('touch-action', 'pan-y pinch-zoom');

  // AC-4: the ingredients panel, without leaving the step
  const opener = page.getByRole('button', { name: fr.cook.ingredients });
  await opener.click();
  const panel = page.getByRole('dialog', { name: fr.cook.ingredients });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveText(['375 g farine', '0,75 l lait', '4,5 œufs', 'sel']);
  await panel.getByRole('button', { name: fr.cook.servings.less }).click();
  await expect(panel.getByRole('listitem').first()).toHaveText('312,5 g farine');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(2, 3));

  // AC-3: the last step, "Finish" back to the card
  await later(page);
  await page.getByRole('button', { name: fr.cook.next }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(3, 3));
  await expect(page.getByRole('button', { name: fr.cook.next })).toHaveCount(0);
  await later(page);
  await page.getByRole('button', { name: fr.cook.finish }).click();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
  expect((await wakeLocks(page)).releases).toBe(1); // AC-5: released on leave

  // kitchen/T02 AC-2: after the reload above the kitchen mode no longer knows it came from the card:
  // "Finish" took its place in the history; Back never goes into the kitchen mode again
  await page.goBack();
  await expect(page).not.toHaveURL(/\/cook\//);
});

// kitchen/T02 AC-2, end review K1: the list, the card, the kitchen mode; leaving it goes back to the
// card in the history, so one Back from the card goes to the list — never twice the card, never the
// kitchen mode again
for (const leave of ['finish', 'quit'] as const) {
  test(`kitchen/T02 K1: list → card → cook → "${leave}" → one Back → the list`, async ({ page }) => {
    await page.clock.install();
    await simulateWakeLock(page, 'granted');
    await simulateApi(page, [recipe()]);
    await page.goto('/recipes');
    await page.goto('/recipes/1');
    await page.getByRole('link', { name: fr.detail.cook }).click();
    await expect(page).toHaveURL(/\/cook\/1$/);
    for (const n of [1, 2, 3]) {
      await later(page);
      await page.getByRole('button', { name: fr.cook.next }).click();
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(n, 3));
    }
    await later(page);
    if (leave === 'finish') await page.getByRole('button', { name: fr.cook.finish }).click();
    else await page.getByRole('link', { name: fr.cook.quit }).click();
    await expect(page).toHaveURL(/\/recipes\/1$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
    await page.goBack();
    await expect(page).toHaveURL(/\/recipes$/);
  });
}

test('kitchen/T02 AC-1: a double tap on Next moves one step; two taps apart move two', async ({ page }) => {
  await page.clock.install();
  await simulateWakeLock(page, 'granted');
  await simulateApi(page, [recipe()]);
  await page.goto('/cook/1?step=1');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(1, 3));
  await page.getByRole('button', { name: fr.cook.next }).dblclick();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(2, 3));
  await expect(page).toHaveURL(/step=2/);
  await later(page);
  await page.getByRole('button', { name: fr.cook.next }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(3, 3));
});

test('opened cold by its address; out-of-range step; "Quit" back to the card', async ({ page }) => {
  await simulateWakeLock(page, 'granted');
  await simulateApi(page, [recipe()]);
  await page.goto('/cook/1?step=42&servings=abc');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(3, 3));
  await page.getByRole('button', { name: fr.cook.ingredients }).click();
  await expect(page.getByRole('dialog').locator('output')).toHaveText(servingsText(4));
  await page.getByRole('dialog').getByRole('button', { name: fr.cook.closeIngredients }).click();
  await page.getByRole('link', { name: fr.cook.quit }).click();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  // kitchen/T02 AC-2: "Quit" took the place of the kitchen mode: Back leaves for the page before it
  await page.goBack();
  await expect(page).not.toHaveURL(/\/cook\//);
});

test('AC-5: no Screen Wake Lock → a discreet message, the kitchen mode works on', async ({ page }) => {
  await simulateWakeLock(page, 'absent');
  await simulateApi(page, [recipe()]);
  await page.goto('/cook/1');
  await expect(page.getByRole('status').filter({ hasText: fr.cook.screenMaySleep })).toBeVisible();
  await page.getByRole('button', { name: fr.cook.next }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(stepLabel(1, 3));
});

test('AC-5: a refused lock says so too', async ({ page }) => {
  await simulateWakeLock(page, 'refused');
  await simulateApi(page, [recipe()]);
  await page.goto('/cook/1');
  await expect(page.getByText(fr.cook.screenMaySleep)).toBeVisible();
});

test('AC-8: missing recipe, and a failure with "Retry"', async ({ page }) => {
  await simulateWakeLock(page, 'granted');
  const api = await simulateApi(page, [recipe()]);
  await page.goto('/cook/99');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.cook.missing);
  await expect(page.getByRole('link', { name: fr.cook.backToList })).toBeVisible();

  api.state.failing = true;
  await page.goto('/cook/1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.cook.error);
  await expect(page.getByRole('link', { name: fr.cook.quit })).toBeVisible();
  await expect(page.getByRole('link', { name: fr.cook.backToList })).toBeVisible();
  api.state.failing = false;
  await page.getByRole('button', { name: fr.common.retry }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
});

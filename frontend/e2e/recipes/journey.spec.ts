import { expect, test } from '@playwright/test';
import en from '../../public/i18n/en.json' with { type: 'json' };
import { simulerApi } from './api-simulated';

// The whole journey of the recipes area at 360 px: create, open, change, delete.
test('create, open, edit and delete a recipe', async ({ page }) => {
  const api = await simulerApi(page);

  await page.goto('/');
  await expect(page).toHaveURL(/\/recipes$/);
  await expect(page).toHaveTitle(en.titles.list);
  await expect(page.getByText(en.list.empty)).toBeVisible();

  // Create
  await page.getByRole('link', { name: en.list.addFirst }).click();
  await expect(page).toHaveTitle(en.titles.new);
  await expect(page.getByLabel(en.form.title)).toBeFocused();
  await page.getByLabel(en.form.title).fill('Crêpes de la Chandeleur');
  await page.getByLabel(en.form.servings).fill('6');
  await page.getByLabel(en.form.quantity).fill('250');
  await page.getByLabel(en.form.unit).fill('g');
  await page.getByLabel(en.form.name).fill('farine');
  await page.getByRole('button', { name: en.form.addIngredient }).click();
  await expect(page.getByLabel(en.form.quantity).nth(1)).toBeFocused();
  await page.getByLabel(en.form.quantity).nth(1).fill('0,5');
  await page.getByLabel(en.form.unit).nth(1).fill('l');
  await page.getByLabel(en.form.name).nth(1).fill('lait');
  await page.getByRole('textbox', { name: 'Step 1', exact: true }).fill('Mélanger la farine et le lait.\nLet it rest for an hour.');
  await page.getByRole('button', { name: en.form.save }).click();

  // Open
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle('Crêpes de la Chandeleur');
  await expect(page.getByText('6 servings')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: '0,5 l lait' })).toBeVisible();
  expect(api.recipes.get(1)?.ingredients[1]).toEqual({ quantity: 0.5, unit: 'l', name: 'lait' });

  // Change
  await page.getByRole('link', { name: en.detail.edit }).click();
  await expect(page).toHaveTitle('Edit — Crêpes de la Chandeleur');
  await page.getByLabel(en.form.title).fill('Crêpes fines');
  await page.getByRole('button', { name: en.form.save }).click();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes fines');
  expect(api.requests).toContain('PUT /api/recipes/1');

  // Delete
  await page.getByRole('button', { name: en.detail.deleteButton }).click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation).toContainText('Delete « Crêpes fines »?');
  await expect(confirmation.getByRole('button', { name: en.detail.delete.cancel })).toBeFocused();
  await confirmation.getByRole('button', { name: en.detail.delete.confirm }).click();
  await expect(page).toHaveURL(/\/recipes$/);
  await expect(page.getByRole('status').filter({ hasText: en.list.deleted })).toBeVisible();
  await expect(page.getByText(en.list.empty)).toBeVisible();
  expect(api.recipes.size).toBe(0);
});

test('leaving a form with unsaved changes asks first', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/recipes');
  await page.getByRole('link', { name: en.list.addFirst }).click();
  await page.getByLabel(en.form.title).fill('Tarte');
  await page.goBack();
  const exit = page.getByRole('dialog');
  await expect(exit).toContainText(en.form.exit.title);
  await exit.getByRole('button', { name: en.form.exit.stay }).click();
  await expect(page).toHaveURL(/\/recipes\/new$/);
  await expect(page.getByLabel(en.form.title)).toHaveValue('Tarte');
});

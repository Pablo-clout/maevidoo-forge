import { expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { simulateApi } from './api-simulated';

// The whole journey of the recipes area at 360 px: create, open, change, delete.
test('create, open, edit and delete a recipe', async ({ page }) => {
  const api = await simulateApi(page);

  await page.goto('/');
  await expect(page).toHaveURL(/\/recipes$/);
  await expect(page).toHaveTitle(fr.titles.list);
  await expect(page.getByText(fr.list.empty)).toBeVisible();

  // Create
  await page.getByRole('link', { name: fr.list.addFirst }).click();
  await expect(page).toHaveTitle(fr.titles.new);
  await expect(page.getByLabel(fr.form.title)).toBeFocused();
  await page.getByLabel(fr.form.title).fill('Crêpes de la Chandeleur');
  await page.getByLabel(fr.form.servings).fill('6');
  await page.getByLabel(fr.form.quantity).fill('250');
  await page.getByLabel(fr.form.unit).fill('g');
  await page.getByLabel(fr.form.name).fill('farine');
  await page.getByRole('button', { name: fr.form.addIngredient }).click();
  await expect(page.getByLabel(fr.form.quantity).nth(1)).toBeFocused();
  await page.getByLabel(fr.form.quantity).nth(1).fill('0,5');
  await page.getByLabel(fr.form.unit).nth(1).fill('l');
  await page.getByLabel(fr.form.name).nth(1).fill('lait');
  await page.getByRole('textbox', { name: fr.form.step.replace('{{number}}', '1'), exact: true }).fill('Mélanger la farine et le lait.\nLaisser reposer une heure.');
  await page.getByRole('button', { name: fr.form.save }).click();

  // Open
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle('Crêpes de la Chandeleur');
  await expect(page.getByText(fr.common.servings.other.replace('{{number}}', '6'))).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: '0,5 l lait' })).toBeVisible();
  expect(api.recipes.get(1)?.ingredients[1]).toEqual({ quantity: 0.5, unit: 'l', name: 'lait' });

  // Change
  await page.getByRole('link', { name: fr.detail.edit }).click();
  await expect(page).toHaveTitle(fr.titles.edit.replace('{{title}}', 'Crêpes de la Chandeleur'));
  await page.getByLabel(fr.form.title).fill('Crêpes fines');
  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes fines');
  expect(api.requests).toContain('PUT /api/recipes/1');

  // Delete
  await page.getByRole('button', { name: fr.detail.deleteButton }).click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation).toContainText(fr.detail.delete.title.replace('{{title}}', 'Crêpes fines'));
  await expect(confirmation.getByRole('button', { name: fr.detail.delete.cancel })).toBeFocused();
  await confirmation.getByRole('button', { name: fr.detail.delete.confirm }).click();
  await expect(page).toHaveURL(/\/recipes$/);
  await expect(page.getByRole('status').filter({ hasText: fr.list.deleted })).toBeVisible();
  await expect(page.getByText(fr.list.empty)).toBeVisible();
  expect(api.recipes.size).toBe(0);
});

test('leaving a form with unsaved changes asks first', async ({ page }) => {
  await simulateApi(page);
  await page.goto('/recipes');
  await page.getByRole('link', { name: fr.list.addFirst }).click();
  await page.getByLabel(fr.form.title).fill('Tarte');
  await page.goBack();
  const exit = page.getByRole('dialog');
  await expect(exit).toContainText(fr.form.exit.title);
  await exit.getByRole('button', { name: fr.form.exit.stay }).click();
  await expect(page).toHaveURL(/\/recipes\/new$/);
  await expect(page.getByLabel(fr.form.title)).toHaveValue('Tarte');
});

test('a long list comes in pages: "See more recipes" adds the next one', async ({ page }) => {
  const at = new Date().toISOString();
  const start = Array.from({ length: 25 }, (_, i) => ({
    id: i + 1,
    title: `Recette ${String(i + 1).padStart(2, '0')}`,
    servings: 2,
    ingredients: [{ quantity: null, unit: null, name: 'sel' }],
    steps: [{ text: 'Cuire.' }],
    version: 0,
    createdAt: at,
    editedAt: at,
  }));
  await simulateApi(page, start);

  await page.goto('/recipes');
  const cards = page.getByRole('listitem');
  await expect(cards).toHaveCount(20);
  await expect(cards.last()).toContainText('Recette 20');

  await page.getByRole('button', { name: fr.list.more }).click();
  await expect(cards).toHaveCount(25);
  await expect(cards.last()).toContainText('Recette 25');
  await expect(page.getByRole('button', { name: fr.list.more })).toHaveCount(0);
});

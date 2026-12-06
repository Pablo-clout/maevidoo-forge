import { Locator, Page, expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { recipe, simulateApi } from './api-simulated';

// The nutrition screen at 360 px: from the recipe card to the values, a change of food, the values
// computed again (AC-8), and its failures.
const t = (template: string, params: Record<string, string | number>) =>
  template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params[name]));
/** The value shown for a nutrient ("331 kcal"); the thousands separator reads as a plain space. */
const value = (page: Page, key: keyof typeof fr.nutrition.nutrients) =>
  page.locator('dl.values .value').filter({ has: page.getByText(fr.nutrition.nutrients[key], { exact: true }) }).locator('dd');
const ingredient = (page: Page, line: string): Locator => page.locator('ul.ingredients li').filter({ hasText: line }).getByRole('button');

test('AC-8: card → values → change the food of an ingredient → values computed again', async ({ page }) => {
  const api = await simulateApi(page, [recipe()]);

  // AC-1: a secondary link on the card; "Cook" stays the main action
  await page.goto('/recipes/1');
  await expect(page.getByRole('link', { name: fr.detail.cook })).toHaveClass(/link--main/);
  await page.getByRole('link', { name: fr.detail.nutrition }).click();
  await expect(page).toHaveURL(/\/nutrition\/1$/);

  // AC-2: one serving's values, read from the recipe then the composition
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.nutrition.title);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle(t(fr.titles.nutritionOf, { title: 'Crêpes de la Chandeleur' }));
  await expect(value(page, 'energyKcal')).toHaveText('331 kcal');
  // the card read the recipe first; the screen reads it again, then sends it
  expect(api.state.requests.slice(1, 3)).toEqual([
    'GET /api/recipes/1',
    `POST /api/nutrition/composition ${JSON.stringify({ servings: 4, ingredients: recipe().ingredients })}`,
  ]);
  await expect(page.getByRole('button', { name: fr.nutrition.perServing })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: fr.nutrition.whole }).click();
  await expect(value(page, 'energyKcal')).toHaveText(/1\s323 kcal/);
  await page.getByRole('button', { name: fr.nutrition.perServing }).click();
  await expect(value(page, 'energyKcal')).toHaveText('331 kcal');

  // AC-3, AC-6: what is counted, and the source
  await expect(page.getByText(fr.nutrition.incomplete)).toHaveCount(0); // every value complete with these foods
  await expect(page.getByText(fr.nutrition.estimated)).toBeVisible();
  await expect(page.getByText(t(fr.nutrition.uncounted.one, { number: 1 }))).toBeVisible();
  await expect(page.getByText(fr.nutrition.source)).toBeVisible();
  await expect(ingredient(page, '250 g farine')).toHaveText(/^\s*250 g farine\s*Farine de blé tendre ou froment T55 \(pour pains\)\s*$/); // weight not repeated
  await expect(ingredient(page, '0,5 l lait')).toContainText('Lait demi-écrémé (aliment moyen)');
  await expect(ingredient(page, '0,5 l lait')).toContainText('≈ 500 g');
  await expect(ingredient(page, '3 œufs')).toContainText('Oeuf cru');
  await expect(ingredient(page, '3 œufs')).toContainText('≈ 150 g');
  await expect(ingredient(page, 'sel')).toContainText(fr.nutrition.weight.noQuantity);

  // AC-4: the food picker, searched with the ingredient's name, then another word
  const flour = ingredient(page, '250 g farine');
  await flour.click();
  const picker = page.getByRole('dialog', { name: t(fr.nutrition.picker.title, { name: 'farine' }) });
  await expect(picker).toBeVisible();
  const search = picker.getByRole('searchbox', { name: fr.nutrition.picker.search });
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('farine');
  // S4: the food counted now first, pressed
  const foods = picker.locator('ul.foods button');
  await expect(foods.first()).toHaveText('Farine de blé tendre ou froment T55 (pour pains)');
  await expect(foods.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(picker.getByRole('button', { name: 'Farine de blé tendre ou froment T45 (pour pâtisserie)' })).toBeVisible();
  await search.fill('T65');
  await expect(picker.getByRole('button', { name: 'Farine de blé tendre ou froment T45 (pour pâtisserie)' })).toHaveCount(0);
  await expect(foods).toHaveText(['Farine de blé tendre ou froment T55 (pour pains)', 'Farine de blé tendre ou froment T65']);
  await picker.getByRole('button', { name: 'Farine de blé tendre ou froment T65' }).click();

  // saved, closed, computed again; the focus is back on the ingredient
  await expect(picker).toBeHidden();
  await expect(flour).toBeFocused();
  await expect(flour).toContainText('Farine de blé tendre ou froment T65');
  await expect(flour).toContainText(fr.nutrition.chosen);
  await expect(value(page, 'energyKcal')).toHaveText('328 kcal');
  expect(api.state.requests).toContain(`PUT /api/nutrition/choices ${JSON.stringify({ ingredient: 'farine', foodCode: '9435' })}`);
  // AC-3: T65 has no saturated fat value in the table → asterisk and note
  await expect(value(page, 'saturatedFat')).toContainText(fr.nutrition.incompleteMark);
  await expect(page.getByText(fr.nutrition.incomplete)).toBeVisible();

  // the choice holds for the recipe when it is opened again
  await page.reload();
  await expect(value(page, 'energyKcal')).toHaveText('328 kcal');

  // AC-4: back to the automatic choice, by keyboard
  await ingredient(page, '250 g farine').focus();
  await page.keyboard.press('Enter');
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: fr.nutrition.picker.automatic }).click();
  await expect(picker).toBeHidden();
  await expect(ingredient(page, '250 g farine')).toBeFocused();
  await expect(ingredient(page, '250 g farine')).toContainText('Farine de blé tendre ou froment T55 (pour pains)');
  await expect(value(page, 'energyKcal')).toHaveText('331 kcal');

  // Escape closes without saving
  await ingredient(page, '3 œufs').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(ingredient(page, '3 œufs')).toBeFocused();

  // back to the card
  await page.getByRole('link', { name: fr.nutrition.back }).click();
  await expect(page).toHaveURL(/\/recipes\/1$/);
});

test('AC-5: a failed save keeps the picker open and "Retry" sends it again; a failed computation keeps the values', async ({ page }) => {
  const api = await simulateApi(page, [recipe()]);
  await page.goto('/nutrition/1');
  await expect(value(page, 'energyKcal')).toHaveText('331 kcal');

  api.state.failing.add('choices');
  await ingredient(page, '250 g farine').click();
  const picker = page.getByRole('dialog');
  await picker.getByRole('searchbox').fill('seigle');
  await picker.getByRole('button', { name: 'Farine de seigle T85' }).click();
  await expect(picker.getByRole('alert')).toContainText(fr.nutrition.picker.saveError);
  await expect(picker).toBeVisible();
  await expect(picker.getByRole('searchbox')).toHaveValue('seigle');
  api.state.failing.delete('choices');
  await picker.getByRole('button', { name: fr.common.retry }).click();
  await expect(picker).toBeHidden();
  await expect(value(page, 'energyKcal')).toHaveText('328 kcal');

  api.state.failing.add('composition');
  await page.getByRole('button', { name: fr.nutrition.whole }).click();
  await ingredient(page, '250 g farine').click();
  await page.getByRole('dialog').getByRole('button', { name: fr.nutrition.picker.automatic }).click();
  await expect(page.getByRole('alert')).toContainText(fr.nutrition.computeError);
  await expect(value(page, 'energyKcal')).toHaveText(/1\s310 kcal/); // the values shown stay
  api.state.failing.delete('composition');
  await page.getByRole('button', { name: fr.common.retry }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(value(page, 'energyKcal')).toHaveText(/1\s323 kcal/);
});

test('AC-5: missing recipe, a recipe that cannot be read, a composition that cannot be computed', async ({ page }) => {
  const api = await simulateApi(page, [recipe()]);
  await page.goto('/nutrition/99');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.nutrition.missing);
  await expect(page.getByRole('link', { name: fr.nutrition.backToList })).toHaveAttribute('href', '/recipes');

  api.state.failing.add('recipe');
  await page.goto('/nutrition/1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.nutrition.error);
  api.state.failing.delete('recipe');
  api.state.failing.add('composition');
  await page.getByRole('button', { name: fr.common.retry }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.nutrition.title);
  await expect(page.getByRole('alert')).toContainText(fr.nutrition.computeError);
  api.state.failing.delete('composition');
  await page.getByRole('button', { name: fr.common.retry }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused(); // S12
  await expect(value(page, 'energyKcal')).toHaveText('331 kcal');
});

test('nutrition/T04: notes in brackets, a name in brackets only, a stock cube, a default food found by the search', async ({ page }) => {
  const api = await simulateApi(page, [
    recipe({
      ingredients: [
        { quantity: 1, unit: 'cube', name: 'bouillon' },
        { quantity: null, unit: null, name: '(facultatif)' },
        { quantity: 1, unit: 'pincée', name: 'sel (facultatif)' },
      ],
    }),
  ]);
  await page.goto('/nutrition/1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(fr.nutrition.title);

  // AC-5: « 1 cube » of stock is a cube of dehydrated stock, 10 g
  await expect(ingredient(page, 'bouillon')).toContainText('Bouillon de volaille, déshydraté');
  await expect(ingredient(page, 'bouillon')).toContainText(t(fr.nutrition.weight.estimated, { grams: 10 }));

  // AC-2: a name in brackets only opens its picker with nothing searched
  await ingredient(page, '(facultatif)').first().click();
  const empty = page.getByRole('dialog', { name: t(fr.nutrition.picker.title, { name: '(facultatif)' }) });
  await expect(empty.getByRole('searchbox')).toHaveValue('');
  await expect(empty).toContainText(fr.nutrition.picker.blank);
  await expect(empty.getByRole('alert')).toHaveCount(0);
  expect(api.state.requests.filter((r) => r.startsWith('GET /api/nutrition/foods'))).toEqual([]);
  // mend N3: a typed text with no word is not sent either; the picker still asks for a food name
  await empty.getByRole('searchbox').fill('(T45)');
  await expect(empty).toContainText(fr.nutrition.picker.blank);
  await expect(empty).not.toContainText(fr.nutrition.picker.searchError);
  expect(api.state.requests.filter((r) => r.startsWith('GET /api/nutrition/foods'))).toEqual([]);
  await empty.getByRole('button', { name: fr.nutrition.picker.close }).click();

  // AC-4: the words find nothing for « crème fraîche », its default food is offered; AC-1: the note is not in the key
  await ingredient(page, 'sel (facultatif)').click();
  const picker = page.getByRole('dialog', { name: t(fr.nutrition.picker.title, { name: 'sel (facultatif)' }) });
  await picker.getByRole('searchbox').fill('crème fraîche');
  await picker.getByRole('button', { name: 'Crème 30% MG, épaisse, rayon frais' }).click();
  await expect(picker).toBeHidden();
  expect([...api.choices.entries()]).toEqual([['sel', '19410']]);
  await expect(ingredient(page, 'sel (facultatif)')).toContainText('Crème 30% MG, épaisse, rayon frais');
});

test('nutrition/T04 mend: a note in a bracket leaves its variant; a recipe with nothing counted shows « — »', async ({ page }) => {
  const api = await simulateApi(page, [
    recipe({ ingredients: [{ quantity: 1, unit: 'pincée', name: 'sel (fin, pour la pâte)' }] }),
    recipe({ id: 2, ingredients: [{ quantity: null, unit: null, name: 'sel' }] }),
  ]);
  await page.goto('/nutrition/1');
  await expect(ingredient(page, 'sel (fin, pour la pâte)')).toContainText('Sel blanc alimentaire');
  // N1: « fin » stays in the key of the choice, « pour la pâte » is a note
  await ingredient(page, 'sel (fin, pour la pâte)').click();
  const picker = page.getByRole('dialog', { name: t(fr.nutrition.picker.title, { name: 'sel (fin, pour la pâte)' }) });
  await picker.getByRole('searchbox').fill('crème fraîche');
  await picker.getByRole('button', { name: 'Crème 30% MG, épaisse, rayon frais' }).click();
  await expect(picker).toBeHidden();
  expect([...api.choices.entries()]).toEqual([['sel fin', '19410']]);

  // N2: no ingredient counted → every value unknown, « — », never « 0 kcal »
  await page.goto('/nutrition/2');
  await expect(value(page, 'energyKcal')).toContainText(fr.nutrition.unknownValue);
  await expect(value(page, 'energyKcal')).not.toContainText('kcal');
  await expect(value(page, 'salt')).toContainText(fr.nutrition.unknownValue);
});

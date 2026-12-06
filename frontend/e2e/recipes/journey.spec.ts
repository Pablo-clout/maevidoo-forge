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

// recipes/T04 AC-4: what is typed while a save runs is never dropped by its answer
test('while a save runs, the fields cannot be changed; the card opens with what was saved', async ({ page }) => {
  const api = await simulateApi(page);
  let answer!: () => void;
  const held = new Promise<void>((ok) => (answer = ok));
  // registered after the simulated API, so it is asked first: the creation waits for the test
  await page.route('**/api/recipes', async (route) => {
    if (route.request().method() === 'POST') await held;
    await route.fallback();
  });
  await page.goto('/recipes/new');
  const title = page.getByLabel(fr.form.title);
  await title.fill('Tarte');
  await page.getByLabel(fr.form.name).fill('pommes');
  await page.getByRole('textbox', { name: fr.form.step.replace('{{number}}', '1'), exact: true }).fill('Cuire.');
  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page.getByRole('button', { name: fr.form.saving })).toBeVisible();

  // the title cannot be reached while the save runs
  await title.click({ force: true });
  await expect(title).not.toBeFocused();
  await page.keyboard.type(' aux pommes');
  await expect(title).toHaveValue('Tarte');

  answer();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tarte');
  expect(api.recipes.get(1)?.title).toBe('Tarte');
});

// recipes/T05 AC-1: a creation whose answer is lost, then « Réessayer », makes one recipe and opens it
test('a lost answer, then Save again: one recipe, and its card opens', async ({ page }) => {
  const api = await simulateApi(page);
  api.creation.answersToLose = 1;
  await page.goto('/recipes/new');
  await page.getByLabel(fr.form.title).fill('Tarte');
  await page.getByLabel(fr.form.name).fill('pommes');
  await page.getByRole('textbox', { name: fr.form.step.replace('{{number}}', '1'), exact: true }).fill('Cuire.');
  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page.getByRole('alert').filter({ hasText: fr.errors.internal_error })).toBeVisible();
  await expect(page).toHaveURL(/\/recipes\/new$/);
  expect(api.recipes.size).toBe(1); // created all the same, the answer lost on the way

  // leaving now says the recipe may already be saved (mend R2); the person stays
  await page.getByRole('button', { name: fr.form.cancel }).click();
  const question = page.getByRole('dialog');
  await expect(question).toContainText(fr.form.exit.maybeSaved.title);
  await expect(question).toContainText(fr.form.exit.maybeSaved.text);
  await question.getByRole('button', { name: fr.form.exit.stay }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tarte');
  expect(api.recipes.size).toBe(1);
  expect(api.creation.keys).toHaveLength(2);
  expect(api.creation.keys[0]).toMatch(/^[0-9a-f-]{36}$/);
  expect(api.creation.keys[1]).toBe(api.creation.keys[0]);
});

// recipes/T05 AC-4: leaving while a creation runs never leaves a recipe created without a word
test('back while a creation runs: « Annuler » unavailable, the screen waits, then opens the recipe created', async ({ page }) => {
  const api = await simulateApi(page);
  let answer!: () => void;
  const held = new Promise<void>((ok) => (answer = ok));
  await page.route('**/api/recipes', async (route) => {
    if (route.request().method() === 'POST') await held;
    await route.fallback();
  });
  await page.goto('/recipes');
  await page.getByRole('link', { name: fr.list.addFirst }).click();
  await page.getByLabel(fr.form.title).fill('Tarte');
  await page.getByLabel(fr.form.name).fill('pommes');
  await page.getByRole('textbox', { name: fr.form.step.replace('{{number}}', '1'), exact: true }).fill('Cuire.');
  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page.getByRole('button', { name: fr.form.saving })).toBeVisible();
  await expect(page.getByRole('button', { name: fr.form.cancel })).toBeDisabled();

  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  answer();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tarte');
  expect(api.recipes.size).toBe(1);
  // the form gave way to the card in the history: back goes to the list
  await page.goBack();
  await expect(page).toHaveURL(/\/recipes$/);
});

test('opened by its address, back while a creation runs: the browser asks before leaving; staying, the recipe opens', async ({ page }) => {
  const api = await simulateApi(page);
  let answer!: () => void;
  const held = new Promise<void>((ok) => (answer = ok));
  await page.route('**/api/recipes', async (route) => {
    if (route.request().method() === 'POST') await held;
    await route.fallback();
  });
  await page.goto('/recipes');
  // a page load of its own (address typed, reload): back leaves the document, no route guard can wait
  await page.goto('/recipes/new');
  await page.getByLabel(fr.form.title).fill('Tarte');
  await page.getByLabel(fr.form.name).fill('pommes');
  await page.getByRole('textbox', { name: fr.form.step.replace('{{number}}', '1'), exact: true }).fill('Cuire.');
  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page.getByRole('button', { name: fr.form.saving })).toBeVisible();

  const asked: string[] = [];
  page.on('dialog', (dialog) => {
    asked.push(dialog.type());
    void dialog.dismiss(); // « Rester »
  });
  await page.goBack({ timeout: 2_000 }).catch(() => null);
  expect(asked).toEqual(['beforeunload']);
  await expect(page).toHaveURL(/\/recipes\/new$/);
  answer();
  await expect(page).toHaveURL(/\/recipes\/1$/);
  expect(api.recipes.size).toBe(1);
});

test('a long list comes in pages: "See more recipes" adds the next one', async ({ page }) => {
  const at = new Date().toISOString();
  const start = Array.from({ length: 25 }, (_, i) => ({
    id: i + 1,
    title: `Recette ${String(i + 1).padStart(2, '0')}`,
    servings: 2,
    category: 'main',
    ingredients: [{ quantity: null, unit: null, name: 'sel' }],
    steps: [{ text: 'Cuire.' }],
    tags: [],
    version: 0,
    createdAt: at,
    editedAt: at,
  }));
  await simulateApi(page, start);

  await page.goto('/recipes');
  const cards = page.locator('.recipes').getByRole('listitem');
  await expect(cards).toHaveCount(20);
  await expect(cards.last()).toContainText('Recette 20');

  await page.getByRole('button', { name: fr.list.more }).click();
  await expect(cards).toHaveCount(25);
  await expect(cards.last()).toContainText('Recette 25');
  await expect(page.getByRole('button', { name: fr.list.more })).toHaveCount(0);
});

test('tidy and find: a category and tags as chips, then search and filter the list', async ({ page }) => {
  const at = new Date().toISOString();
  const base = { servings: 4, steps: [{ text: 'Cuire.' }], version: 0, createdAt: at, editedAt: at };
  const api = await simulateApi(page, [
    { ...base, id: 1, title: 'Poulet rôti', category: 'main', ingredients: [{ quantity: null, unit: null, name: 'poulet' }], tags: ['rapide'] },
    { ...base, id: 2, title: 'Crème brûlée', category: 'dessert', ingredients: [{ quantity: null, unit: null, name: 'œufs' }], tags: ['été'] },
  ]);

  // A new recipe: its category, an existing tag picked from the suggestions, a new one with Enter
  await page.goto('/recipes/new');
  await page.getByLabel(fr.form.title).fill('Tarte aux pommes');
  await page.getByLabel(fr.form.name).fill('pommes');
  await page.getByRole('textbox', { name: fr.form.step.replace('{{number}}', '1'), exact: true }).fill('Cuire.');
  await page.getByLabel(fr.form.category).selectOption({ label: fr.categories.dessert });
  const tags = page.getByRole('combobox', { name: fr.form.tags });
  await tags.fill('rap');
  await page.getByRole('option', { name: 'rapide', exact: true }).click();
  await tags.fill('Été');
  await expect(page.getByRole('option', { name: 'été', exact: true })).toBeVisible();
  await tags.press('ArrowDown');
  await tags.press('ArrowDown');
  await tags.press('Enter');
  await tags.fill('Goûter');
  await tags.press('Enter');
  await page.getByRole('button', { name: fr.form.save }).click();
  await expect(page).toHaveURL(/\/recipes\/3$/);
  expect(api.recipes.get(3)).toMatchObject({ category: 'dessert', tags: ['rapide', 'été', 'goûter'] });

  // A tag of the card opens the list filtered on it
  await page.getByRole('link', { name: 'rapide', exact: true }).click();
  await expect(page).toHaveURL(/\/recipes\?tag=rapide$/);
  const cards = page.locator('.recipes').getByRole('listitem');
  await expect(cards).toHaveText([/Poulet rôti/, /Tarte aux pommes/]);

  // A second tag from the suggestions (accents ignored): recipes with both
  const filter = page.getByRole('combobox', { name: fr.list.tags });
  await filter.fill('ete');
  await page.getByRole('option', { name: 'été', exact: true }).click();
  await expect(page).toHaveURL(/tag=rapide&tag=%C3%A9t%C3%A9$/);
  await expect(cards).toHaveText([/Tarte aux pommes/]);

  // Remove both chips, then a category and the search
  await page.getByRole('button', { name: fr.list.removeTag.replace('{{tag}}', 'rapide') }).click();
  await page.getByRole('button', { name: fr.list.removeTag.replace('{{tag}}', 'été') }).click();
  await expect(page).toHaveURL(/\/recipes$/);
  await page.getByRole('link', { name: fr.categories.dessert, exact: true }).click();
  await expect(cards).toHaveText([/Crème brûlée/, /Tarte aux pommes/]);
  await page.getByRole('link', { name: fr.list.allCategories, exact: true }).click();
  await page.getByRole('searchbox', { name: fr.list.search }).fill('creme');
  await expect(page).toHaveURL(/\?q=creme$/);
  await expect(cards).toHaveText([/Crème brûlée/]);

  // Back from a card finds the list as it was
  await cards.first().getByRole('link').click();
  await page.goBack();
  await expect(page.getByRole('searchbox', { name: fr.list.search })).toHaveValue('creme');
  await expect(cards).toHaveText([/Crème brûlée/]);

  // Nothing matches
  await page.getByRole('searchbox', { name: fr.list.search }).fill('pizza');
  await expect(page.getByText(fr.list.noResult)).toBeVisible();
  await page.getByRole('link', { name: fr.list.clearFilters }).click();
  await expect(cards).toHaveCount(3);
});

// screen-arrival/T01 AC-1, AC-2: the address follows the search and the filters, the focus stays put
test('searching with a pause, choosing tags or a category: the focus stays in the control used', async ({ page }) => {
  const at = new Date().toISOString();
  const base = { servings: 4, steps: [{ text: 'Cuire.' }], version: 0, createdAt: at, editedAt: at };
  await simulateApi(page, [
    { ...base, id: 1, title: 'Poulet rôti', category: 'main', ingredients: [{ quantity: null, unit: null, name: 'poulet' }], tags: ['rapide'] },
    { ...base, id: 2, title: 'Crème brûlée', category: 'dessert', ingredients: [{ quantity: null, unit: null, name: 'œufs' }], tags: ['été'] },
  ]);
  await page.goto('/recipes');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

  // Typed on the keyboard (fill() would put the focus back each time), with a pause longer than 300 ms
  const search = page.getByRole('searchbox', { name: fr.list.search });
  await search.click();
  await page.keyboard.type('creme');
  await expect(page).toHaveURL(/\?q=creme$/);
  await page.waitForTimeout(800); // the pause the person makes between two words is what is tested
  await page.keyboard.type(' brulee');
  await expect(search).toHaveValue('creme brulee');
  await expect(search).toBeFocused();
  await expect(page).toHaveURL(/\?q=creme(\+|%20)brulee$/);
  await search.clear();
  await expect(page).toHaveURL(/\/recipes$/);

  // A tag chosen with the keyboard, then removed: the focus stays in the tag filter
  const filter = page.getByRole('combobox', { name: fr.list.tags });
  await filter.click();
  await page.keyboard.type('rap');
  await expect(page.getByRole('option', { name: 'rapide', exact: true })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\?tag=rapide$/);
  await expect(filter).toBeFocused();
  await page.keyboard.press('Backspace');
  await expect(page).toHaveURL(/\/recipes$/);
  await expect(filter).toBeFocused();

  // A category: the focus stays on the link pressed
  const dessert = page.getByRole('link', { name: fr.categories.dessert, exact: true });
  await dessert.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\?category=dessert$/);
  await expect(dessert).toBeFocused();
});

// screen-arrival/T01 end review (mend): "Tout afficher" goes away with the result: the focus goes to the heading, not <body>
test('"Show all" on a search without result puts the focus on the heading', async ({ page }) => {
  const at = new Date().toISOString();
  const base = { servings: 4, steps: [{ text: 'Cuire.' }], version: 0, createdAt: at, editedAt: at, tags: [] };
  await simulateApi(page, [
    { ...base, id: 1, title: 'Poulet rôti', category: 'main', ingredients: [{ quantity: null, unit: null, name: 'poulet' }] },
  ]);
  await page.goto('/recipes?q=zzqqxx-nothing');
  await expect(page.getByText(fr.list.noResult)).toBeVisible();
  const showAll = page.getByRole('link', { name: fr.list.clearFilters });
  await showAll.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/recipes$/);
  await expect(page.locator('.recipes').getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1, name: fr.list.title })).toBeFocused();
});

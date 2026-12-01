import { expect, test } from '@playwright/test';
import fr from '../../public/i18n/fr.json' with { type: 'json' };
import { simulerApi } from './api-simulee';

// The whole journey of the recettes area at 360 px: create, open, change, delete.
test('créer, ouvrir, modifier et supprimer une recette', async ({ page }) => {
  const api = await simulerApi(page);

  await page.goto('/');
  await expect(page).toHaveURL(/\/recettes$/);
  await expect(page).toHaveTitle(fr.titres.liste);
  await expect(page.getByText(fr.liste.vide)).toBeVisible();

  // Create
  await page.getByRole('link', { name: fr.liste.ajouterPremiere }).click();
  await expect(page).toHaveTitle(fr.titres.nouvelle);
  await expect(page.getByLabel(fr.formulaire.titre)).toBeFocused();
  await page.getByLabel(fr.formulaire.titre).fill('Crêpes de la Chandeleur');
  await page.getByLabel(fr.formulaire.portions).fill('6');
  await page.getByLabel(fr.formulaire.quantite).fill('250');
  await page.getByLabel(fr.formulaire.unite).fill('g');
  await page.getByLabel(fr.formulaire.nom).fill('farine');
  await page.getByRole('button', { name: fr.formulaire.ajouterIngredient }).click();
  await expect(page.getByLabel(fr.formulaire.quantite).nth(1)).toBeFocused();
  await page.getByLabel(fr.formulaire.quantite).nth(1).fill('0,5');
  await page.getByLabel(fr.formulaire.unite).nth(1).fill('l');
  await page.getByLabel(fr.formulaire.nom).nth(1).fill('lait');
  await page.getByRole('textbox', { name: 'Étape 1', exact: true }).fill('Mélanger la farine et le lait.\nLaisser reposer une heure.');
  await page.getByRole('button', { name: fr.formulaire.enregistrer }).click();

  // Open
  await expect(page).toHaveURL(/\/recettes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes de la Chandeleur');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle('Crêpes de la Chandeleur');
  await expect(page.getByText('6 portions')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: '0,5 l lait' })).toBeVisible();
  expect(api.recettes.get(1)?.ingredients[1]).toEqual({ quantite: 0.5, unite: 'l', nom: 'lait' });

  // Change
  await page.getByRole('link', { name: fr.fiche.modifier }).click();
  await expect(page).toHaveTitle('Modifier — Crêpes de la Chandeleur');
  await page.getByLabel(fr.formulaire.titre).fill('Crêpes fines');
  await page.getByRole('button', { name: fr.formulaire.enregistrer }).click();
  await expect(page).toHaveURL(/\/recettes\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Crêpes fines');
  expect(api.requetes).toContain('PUT /api/recettes/1');

  // Delete
  await page.getByRole('button', { name: fr.fiche.supprimer }).click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation).toContainText('Supprimer « Crêpes fines » ?');
  await expect(confirmation.getByRole('button', { name: fr.fiche.suppression.annuler })).toBeFocused();
  await confirmation.getByRole('button', { name: fr.fiche.suppression.confirmer }).click();
  await expect(page).toHaveURL(/\/recettes$/);
  await expect(page.getByRole('status').filter({ hasText: fr.liste.supprimee })).toBeVisible();
  await expect(page.getByText(fr.liste.vide)).toBeVisible();
  expect(api.recettes.size).toBe(0);
});

test('quitter un formulaire modifié par le bouton retour demande d’abord', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/recettes');
  await page.getByRole('link', { name: fr.liste.ajouterPremiere }).click();
  await page.getByLabel(fr.formulaire.titre).fill('Tarte');
  await page.goBack();
  const sortie = page.getByRole('dialog');
  await expect(sortie).toContainText(fr.formulaire.sortie.titre);
  await sortie.getByRole('button', { name: fr.formulaire.sortie.rester }).click();
  await expect(page).toHaveURL(/\/recettes\/nouvelle$/);
  await expect(page.getByLabel(fr.formulaire.titre)).toHaveValue('Tarte');
});

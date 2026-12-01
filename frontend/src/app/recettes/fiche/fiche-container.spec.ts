import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { appError } from '@app/shared-state/core';
import { bouton, dialogue, dialogueOuvert, lien, textesMessages } from '@app/ui-wrapper/testing';
import { Annonceur } from '../../core/annonces/annonceur';
import { texte } from '../../core/i18n/transloco-test';
import { ouvrir, recette } from '../ecrans.testing';
import { FicheContainer } from './fiche-container';

describe('Fiche de recette', () => {
  const chargee = { statutRecette: 'success' as const, recette: recette() };

  it('opens the recipe of the address and shows it', async () => {
    const { facade, racine } = await ouvrir('/recettes/7', FicheContainer, chargee);
    expect(facade.appelsDe('select')).toEqual([[7]]);
    expect(racine.querySelector('h1')?.textContent).toContain('Crêpes');
    expect(racine.textContent).toContain('4 portions');
    expect([...racine.querySelectorAll('ul li')].map((li) => li.textContent?.trim())).toEqual(['200 g farine', '0,5 citron', 'sel']);
    const etapes = [...racine.querySelectorAll('ol li')].map((li) => li.textContent?.trim());
    expect(etapes).toEqual(['Mélanger.\nLaisser reposer.', 'Cuire.']);
    expect(lien(racine, texte('fiche.modifier')).href()).toBe('/recettes/7/modifier');
    expect(lien(racine, texte('commun.mesRecettes')).href()).toBe('/recettes');
    expect(bouton(racine, texte('fiche.supprimer'))).toBeTruthy();
    expect(TestBed.inject(Title).getTitle()).toBe('Crêpes');
  });

  it('404, or an id that is not a number: "Cette recette n\'existe plus" and a link to the list', async () => {
    const { facade, racine } = await ouvrir('/recettes/abc', FicheContainer, {
      statutRecette: 'error',
      erreurRecette: appError(404, 'recette_introuvable'),
    });
    expect(facade.appelsDe('select')).toEqual([[Number.NaN]]);
    expect(racine.querySelector('h1')?.textContent).toContain(texte('fiche.introuvable'));
    expect(lien(racine, texte('fiche.retourListe')).href()).toBe('/recettes');
  });

  it('unreachable or 500: "Impossible d\'ouvrir la recette." and "Réessayer"', async () => {
    const { facade, racine } = await ouvrir('/recettes/7', FicheContainer, { statutRecette: 'error', erreurRecette: appError(500) });
    expect(racine.querySelector('h1')?.textContent).toContain(texte('fiche.erreur'));
    bouton(racine, texte('commun.reessayer')).appuyer();
    expect(facade.appelsDe('select')).toEqual([[7], [7]]);
  });

  it('delete: asks first, focus on "Annuler"; cancelling changes nothing and gives the focus back', async () => {
    const { facade, racine, stable } = await ouvrir('/recettes/7', FicheContainer, chargee);
    const supprimer = bouton(racine, texte('fiche.supprimer'));
    supprimer.element.focus();
    supprimer.appuyer();
    await stable();
    const d = dialogue(racine);
    expect(d.estOuvert()).toBe(true);
    expect(d.titre()).toBe('Supprimer « Crêpes » ?');
    expect(d.texte()).toBe(texte('fiche.suppression.texte'));
    expect(d.bouton(texte('fiche.suppression.annuler')).aLeFocus()).toBe(true);
    d.bouton(texte('fiche.suppression.annuler')).appuyer();
    await stable();
    expect(dialogueOuvert(racine)).toBeNull();
    expect(supprimer.aLeFocus()).toBe(true);
    expect(facade.appelsDe('remove')).toEqual([]);
  });

  it('delete: Escape closes without acting', async () => {
    const { facade, racine, stable } = await ouvrir('/recettes/7', FicheContainer, chargee);
    bouton(racine, texte('fiche.supprimer')).appuyer();
    await stable();
    dialogue(racine).echap();
    await stable();
    expect(dialogueOuvert(racine)).toBeNull();
    expect(facade.appelsDe('remove')).toEqual([]);
  });

  it('delete confirmed: removes, back to the list, "Recette supprimée" announced', async () => {
    const { facade, racine, router, stable } = await ouvrir('/recettes/7', FicheContainer, chargee);
    const annonce = vi.spyOn(TestBed.inject(Annonceur), 'annoncer');
    bouton(racine, texte('fiche.supprimer')).appuyer();
    await stable();
    dialogue(racine).bouton(texte('fiche.suppression.confirmer')).appuyer();
    await vi.waitFor(() => expect(router.url).toBe('/recettes'));
    expect(facade.appelsDe('remove')).toEqual([[7]]);
    expect(annonce).toHaveBeenCalledWith('liste.supprimee');
  });

  it('delete: a double press sends one request', async () => {
    const { facade, racine, stable } = await ouvrir('/recettes/7', FicheContainer, chargee);
    let fin!: (ok: boolean) => void;
    facade.reponseRemove = () => {
      facade.statutSuppression.set('loading');
      return new Promise((ok) => (fin = ok));
    };
    bouton(racine, texte('fiche.supprimer')).appuyer();
    await stable();
    const confirmer = dialogue(racine).bouton(texte('fiche.suppression.confirmer'));
    confirmer.appuyer();
    await stable();
    confirmer.appuyer();
    expect(facade.appelsDe('remove')).toHaveLength(1);
    expect(confirmer.estOccupe()).toBe(true);
    fin(true);
  });

  it('delete failed: the dialog closes, the card stays, the message says so', async () => {
    const { facade, racine, router, stable } = await ouvrir('/recettes/7', FicheContainer, chargee);
    facade.reponseRemove = async () => {
      facade.statutSuppression.set('error');
      facade.erreurSuppression.set(appError(500, 'erreur_interne'));
      return false;
    };
    const supprimer = bouton(racine, texte('fiche.supprimer'));
    supprimer.appuyer();
    await stable();
    dialogue(racine).bouton(texte('fiche.suppression.confirmer')).appuyer();
    await vi.waitFor(() => expect(dialogueOuvert(racine)).toBeNull());
    await stable();
    expect(router.url).toBe('/recettes/7');
    expect(textesMessages(racine)).toContain(texte('fiche.suppression.echec'));
    expect(racine.querySelector('h1')?.textContent).toContain('Crêpes');
    expect(supprimer.aLeFocus()).toBe(true);
  });

  it('a removal finishing after the person left neither navigates nor announces', async () => {
    const { facade, racine, router, stable } = await ouvrir('/recettes/7', FicheContainer, chargee);
    const annonce = vi.spyOn(TestBed.inject(Annonceur), 'annoncer');
    let fin!: (ok: boolean) => void;
    facade.reponseRemove = () => new Promise((ok) => (fin = ok));
    bouton(racine, texte('fiche.supprimer')).appuyer();
    await stable();
    dialogue(racine).bouton(texte('fiche.suppression.confirmer')).appuyer();
    expect(await router.navigateByUrl('/ailleurs')).toBe(true);
    const navigation = vi.spyOn(router, 'navigate');
    fin(true);
    await stable();
    expect(router.url).toBe('/ailleurs');
    expect(navigation).not.toHaveBeenCalled();
    expect(annonce).not.toHaveBeenCalled();
  });
});

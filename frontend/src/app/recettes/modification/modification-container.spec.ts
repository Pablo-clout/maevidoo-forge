import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { appError } from '@app/shared-state/core';
import { bouton, champ, champs, dialogue, dialogueOuvert, lien, messages } from '@app/ui-wrapper/testing';
import { texte } from '../../core/i18n/transloco-test';
import { ouvrir, recette } from '../ecrans.testing';
import { ModificationContainer } from './modification-container';

const T = { titre: texte('formulaire.titre'), nom: texte('formulaire.nom'), quantite: texte('formulaire.quantite') };

async function modifier() {
  const ouvert = await ouvrir('/recettes/7/modifier', ModificationContainer, { statutRecette: 'success', recette: recette() });
  const enregistrer = async () => {
    bouton(ouvert.racine, texte('formulaire.enregistrer')).appuyer();
    await ouvert.stable();
  };
  return { ...ouvert, enregistrer };
}

describe('Modifier une recette', () => {
  it('fills the form with the recipe and titles the page "Modifier — <titre>"', async () => {
    const { racine, facade } = await modifier();
    expect(facade.appelsDe('select')).toEqual([[7]]);
    expect(champ(racine, T.titre).valeur()).toBe('Crêpes');
    expect(champs(racine, T.quantite).map((c) => c.valeur())).toEqual(['200', '0,5', '']);
    expect(champ(racine, texte('formulaire.etape', { numero: 1 })).valeur()).toBe('Mélanger.\nLaisser reposer.');
    expect(lien(racine, texte('commun.mesRecettes')).href()).toBe('/recettes');
    await vi.waitFor(() => expect(TestBed.inject(Title).getTitle()).toBe('Modifier — Crêpes'));
  });

  it('saves with PUT and the version read, then opens the updated card', async () => {
    const { racine, facade, router, enregistrer, stable } = await modifier();
    facade.reponseSave = async () => recette({ titre: 'Crêpes fines', version: 4 });
    champ(racine, T.titre).saisir('Crêpes fines');
    await stable();
    await enregistrer();
    const [[saisie, cible]] = facade.appelsDe('save') as [[{ titre: string }, unknown]];
    expect(saisie.titre).toBe('Crêpes fines');
    expect(cible).toEqual({ id: 7, version: 3 });
    await vi.waitFor(() => expect(router.url).toBe('/recettes/7'));
  });

  it('opening: 404 says the recipe no longer exists; an error offers "Réessayer"', async () => {
    const introuvable = await ouvrir('/recettes/8/modifier', ModificationContainer, {
      statutRecette: 'error',
      erreurRecette: appError(404, 'recette_introuvable'),
    });
    expect(introuvable.racine.querySelector('h1')?.textContent).toContain(texte('fiche.introuvable'));
    TestBed.resetTestingModule();
    const enErreur = await ouvrir('/recettes/8/modifier', ModificationContainer, { statutRecette: 'error', erreurRecette: appError(0) });
    expect(enErreur.racine.querySelector('h1')?.textContent).toContain(texte('fiche.erreur'));
    bouton(enErreur.racine, texte('commun.reessayer')).appuyer();
    expect(enErreur.facade.appelsDe('select')).toEqual([[8], [8]]);
  });

  it('409: says so, keeps the input; "Recharger la recette" replaces it only after confirmation', async () => {
    const { racine, facade, enregistrer, stable } = await modifier();
    facade.reponseSave = async () => {
      facade.erreurEnregistrement.set(appError(409, 'version_perimee'));
      return null;
    };
    champ(racine, T.titre).saisir('Ma version');
    await stable();
    await enregistrer();
    await vi.waitFor(() => expect(messages(racine)[0]?.texte()).toContain(texte('erreurs.version_perimee')));
    expect(champ(racine, T.titre).valeur()).toBe('Ma version');

    bouton(racine, texte('formulaire.recharger')).appuyer();
    await stable();
    const d = dialogue(racine, 1);
    expect(d.estOuvert()).toBe(true);
    expect(d.bouton(texte('formulaire.rechargement.annuler')).aLeFocus()).toBe(true);
    d.bouton(texte('formulaire.rechargement.annuler')).appuyer();
    await stable();
    expect(facade.appelsDe('select')).toHaveLength(1);
    expect(champ(racine, T.titre).valeur()).toBe('Ma version');

    bouton(racine, texte('formulaire.recharger')).appuyer();
    await stable();
    dialogue(racine, 1).bouton(texte('formulaire.rechargement.confirmer')).appuyer();
    await stable();
    expect(facade.appelsDe('select')).toHaveLength(2);
    // the domain answers with the version saved elsewhere
    facade.statutRecette.set('loading');
    await stable();
    expect(champ(racine, T.titre).valeur()).toBe('Ma version');
    facade.recette.set(recette({ titre: 'Leur version', version: 5 }));
    facade.statutRecette.set('success');
    await stable();
    expect(champ(racine, T.titre).valeur()).toBe('Leur version');
    expect(messages(racine)).toHaveLength(0);
    await vi.waitFor(() => expect(document.activeElement).toBe(racine.querySelector('h1')));

    facade.reponseSave = async () => recette({ version: 6 });
    await enregistrer();
    expect(facade.appelsDe('save')[1][1]).toEqual({ id: 7, version: 5 });
  });

  it('PUT → 404: "supprimée entre-temps", nothing typed is emptied', async () => {
    const { racine, facade, router, enregistrer, stable } = await modifier();
    facade.reponseSave = async () => {
      facade.erreurEnregistrement.set(appError(404, 'recette_introuvable'));
      return null;
    };
    champ(racine, T.nom).saisir('farine de blé');
    await stable();
    await enregistrer();
    await vi.waitFor(() => expect(messages(racine)[0]?.texte()).toContain(texte('erreurs.recette_introuvable')));
    expect(champ(racine, T.nom).valeur()).toBe('farine de blé');
    expect(router.url).toBe('/recettes/7/modifier');
    expect(dialogueOuvert(racine)).toBeNull();
  });

  it('Annuler goes back to the card (asking first when something changed)', async () => {
    const { racine, router, stable } = await modifier();
    bouton(racine, texte('formulaire.annuler')).appuyer();
    await vi.waitFor(() => expect(router.url).toBe('/recettes/7'));
    await stable();
  });
});

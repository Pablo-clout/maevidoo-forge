import { appError } from '@app/shared-state/core';
import { bouton, champ, champs, dialogue, dialogueOuvert, messages } from '@app/ui-wrapper/testing';
import { texte } from '../../core/i18n/transloco-test';
import { ouvrir, recette } from '../ecrans.testing';
import { NouvelleContainer } from './nouvelle-container';

const T = {
  titre: texte('formulaire.titre'),
  portions: texte('formulaire.portions'),
  quantite: texte('formulaire.quantite'),
  unite: texte('formulaire.unite'),
  nom: texte('formulaire.nom'),
  etape: (n: number) => texte('formulaire.etape', { numero: n }),
  enregistrer: texte('formulaire.enregistrer'),
};

async function nouvelle() {
  const ouvert = await ouvrir('/recettes/nouvelle', NouvelleContainer);
  const { racine, stable } = ouvert;
  const remplir = async (titre = 'Crêpes', nom = 'farine', etape = 'Mélanger.') => {
    champ(racine, T.titre).saisir(titre);
    champ(racine, T.nom).saisir(nom);
    champ(racine, T.etape(1)).saisir(etape);
    await stable();
  };
  const enregistrer = async () => {
    bouton(racine, T.enregistrer).appuyer();
    await stable();
  };
  return { ...ouvert, remplir, enregistrer };
}

describe('Nouvelle recette (formulaire)', () => {
  it('opens with one empty ingredient row, one empty step row, 4 portions, the focus on the title', async () => {
    const { racine } = await nouvelle();
    expect(racine.querySelector('h1')?.textContent).toContain(texte('formulaire.titreNouvelle'));
    expect(champ(racine, T.titre).aLeFocus()).toBe(true);
    expect(champ(racine, T.portions).valeur()).toBe('4');
    expect(champ(racine, T.portions).modeSaisie()).toBe('numeric');
    expect(champs(racine, T.quantite)).toHaveLength(1);
    expect(champ(racine, T.quantite).modeSaisie()).toBe('decimal');
    expect(champs(racine, T.nom).map((c) => c.valeur())).toEqual(['']);
    expect(champ(racine, T.etape(1)).estMultiligne()).toBe(true);
  });

  it('adding a row puts the focus in it; "Retirer" names its row; removing moves the focus back', async () => {
    const { racine, stable } = await nouvelle();
    bouton(racine, texte('formulaire.ajouterIngredient')).appuyer();
    await stable();
    bouton(racine, texte('formulaire.ajouterIngredient')).appuyer();
    await stable();
    expect(champs(racine, T.quantite)).toHaveLength(3);
    expect(champ(racine, T.quantite, 2).aLeFocus()).toBe(true);
    bouton(racine, texte('formulaire.retirerIngredient', { numero: 3 })).appuyer();
    await stable();
    expect(champs(racine, T.quantite)).toHaveLength(2);
    expect(champ(racine, T.quantite, 1).aLeFocus()).toBe(true);
    bouton(racine, texte('formulaire.retirerIngredient', { numero: 1 })).appuyer();
    await stable();
    expect(champ(racine, T.quantite, 0).aLeFocus()).toBe(true);
    bouton(racine, texte('formulaire.retirerIngredient', { numero: 1 })).appuyer();
    await stable();
    expect(champs(racine, T.quantite)).toHaveLength(0);
    expect(bouton(racine, texte('formulaire.ajouterIngredient')).aLeFocus()).toBe(true);

    bouton(racine, texte('formulaire.ajouterEtape')).appuyer();
    await stable();
    expect(champ(racine, T.etape(2)).aLeFocus()).toBe(true);
    bouton(racine, texte('formulaire.retirerEtape', { numero: 2 })).appuyer();
    await stable();
    expect(champ(racine, T.etape(1)).aLeFocus()).toBe(true);
  });

  it('Enter in a field does not save', async () => {
    const { racine, facade, remplir } = await nouvelle();
    await remplir();
    champ(racine, T.nom).touche('Enter');
    expect(facade.appelsDe('save')).toEqual([]);
  });

  it('a refused save shows each message under its field, tied to it, focus on the first', async () => {
    const { racine, facade, enregistrer, stable } = await nouvelle();
    champ(racine, T.titre).saisir('x'.repeat(121));
    champ(racine, T.portions).saisir('0');
    champ(racine, T.quantite).saisir('abc');
    await stable();
    await enregistrer();
    expect(facade.appelsDe('save')).toEqual([]);
    const titre = champ(racine, T.titre);
    expect(titre.erreur()).toContain(texte('erreurs.trop_long', { max: 120 }));
    expect(titre.estInvalide()).toBe(true);
    expect(titre.erreurLiee()).toBe(true);
    expect(titre.aLeFocus()).toBe(true);
    expect(champ(racine, T.portions).erreur()).toContain(texte('erreurs.hors_limites', { min: 1, max: 100 }));
    expect(champ(racine, T.quantite).erreur()).toContain(texte('erreurs.format', { exemple: '0,5' }));
    expect(champ(racine, T.nom).erreur()).toContain(texte('erreurs.obligatoire'));
    expect(racine.textContent).toContain(texte('erreurs.liste_vide', { quoi: texte('formulaire.auMoins.etape') }));
  });

  it('an empty form asks for one ingredient and one step under their lists', async () => {
    const { racine, enregistrer, stable } = await nouvelle();
    champ(racine, T.titre).saisir('Crêpes');
    await stable();
    await enregistrer();
    const listes = [...racine.querySelectorAll('.erreur-liste')].map((p) => p.textContent?.trim());
    expect(listes).toEqual([
      texte('erreurs.liste_vide', { quoi: texte('formulaire.auMoins.ingredient') }),
      texte('erreurs.liste_vide', { quoi: texte('formulaire.auMoins.etape') }),
    ]);
    expect(document.activeElement).toBe(racine.querySelector('.erreur-liste'));
  });

  it('sends the trimmed recipe, "0,5" read as 0.5, empty rows ignored; then opens the card', async () => {
    const { racine, facade, router, remplir, enregistrer, stable } = await nouvelle();
    facade.reponseSave = async () => recette({ id: 12 });
    bouton(racine, texte('formulaire.ajouterIngredient')).appuyer();
    await stable();
    await remplir('  Crêpes  ', ' farine ');
    champ(racine, T.quantite).saisir('0,5');
    champ(racine, T.unite).saisir(' kg ');
    bouton(racine, texte('formulaire.ajouterEtape')).appuyer();
    await stable();
    await enregistrer();
    expect(facade.appelsDe('save')).toEqual([
      [{ titre: 'Crêpes', portions: 4, ingredients: [{ quantite: 0.5, unite: 'kg', nom: 'farine' }], etapes: [{ texte: 'Mélanger.' }] }],
    ]);
    await vi.waitFor(() => expect(router.url).toBe('/recettes/12'));
  });

  it('a 400 shows under the row the person sees, even after an ignored empty row', async () => {
    const { racine, facade, remplir, enregistrer, stable } = await nouvelle();
    facade.reponseSave = async () => {
      facade.erreurEnregistrement.set(appError(400, 'saisie_invalide', [{ champ: 'ingredients[0].nom', code: 'trop_long' }]));
      return null;
    };
    // row 1 left empty, row 2 filled: the server's index 0 is the displayed row 2
    await remplir();
    champ(racine, T.nom).saisir('');
    bouton(racine, texte('formulaire.ajouterIngredient')).appuyer();
    await stable();
    champ(racine, T.nom, 1).saisir('farine');
    await stable();
    await enregistrer();
    await vi.waitFor(() => expect(champ(racine, T.nom, 1).erreur()).toContain(texte('erreurs.trop_long', { max: 120 })));
    expect(champ(racine, T.nom, 0).erreur()).toBeNull();
    expect(champ(racine, T.nom, 1).aLeFocus()).toBe(true);
    expect(messages(racine)).toHaveLength(0);
  });

  it.each([
    ['the network', appError(0)],
    ['a 500', appError(500, 'erreur_interne')],
    ['a 502 in plain text from the proxy', appError(502)],
  ])('a save failing on %s keeps the form filled and says so; Enregistrer works again', async (_, erreur) => {
    const { racine, facade, remplir, enregistrer, stable } = await nouvelle();
    facade.reponseSave = async () => {
      facade.erreurEnregistrement.set(erreur);
      return null;
    };
    await remplir();
    await enregistrer();
    await vi.waitFor(() => expect(messages(racine).map((m) => m.texte())).toEqual([texte('erreurs.erreur_interne')]));
    expect(messages(racine)[0].role()).toBe('alert');
    expect(champ(racine, T.titre).valeur()).toBe('Crêpes');
    await enregistrer();
    expect(facade.appelsDe('save')).toHaveLength(2);
    await stable();
  });

  it('while sending: "Enregistrement…", and a second press sends nothing', async () => {
    const { racine, facade, remplir, enregistrer } = await nouvelle();
    facade.reponseSave = () => {
      facade.statutEnregistrement.set('loading');
      return new Promise(() => undefined);
    };
    await remplir();
    await enregistrer();
    const occupe = bouton(racine, texte('formulaire.enregistrement'));
    expect(occupe.estOccupe()).toBe(true);
    occupe.appuyer();
    expect(facade.appelsDe('save')).toHaveLength(1);
  });

  it('leaving with changes asks first (focus on "Rester"); Rester and Escape stay, Quitter leaves', async () => {
    const { racine, router, ecran, stable } = await nouvelle();
    expect(ecran.aDesModifications()).toBe(false);
    champ(racine, T.titre).saisir('Crêpes');
    await stable();
    expect(ecran.aDesModifications()).toBe(true);

    let navigation = router.navigateByUrl('/ailleurs');
    await vi.waitFor(() => expect(dialogueOuvert(racine)).not.toBeNull());
    const d = dialogue(racine);
    expect(d.titre()).toBe(texte('formulaire.sortie.titre'));
    expect(d.texte()).toBe(texte('formulaire.sortie.texte'));
    expect(d.bouton(texte('formulaire.sortie.rester')).aLeFocus()).toBe(true);
    d.bouton(texte('formulaire.sortie.rester')).appuyer();
    expect(await navigation).toBe(false);
    await stable();

    navigation = router.navigateByUrl('/ailleurs');
    await vi.waitFor(() => expect(dialogueOuvert(racine)).not.toBeNull());
    dialogue(racine).echap();
    expect(await navigation).toBe(false);
    expect(champ(racine, T.titre).valeur()).toBe('Crêpes');
    await stable();

    bouton(racine, texte('formulaire.annuler')).appuyer();
    await vi.waitFor(() => expect(dialogueOuvert(racine)).not.toBeNull());
    dialogue(racine).bouton(texte('formulaire.sortie.quitter')).appuyer();
    await vi.waitFor(() => expect(router.url).toBe('/recettes'));
  });

  it('closing or reloading the tab with changes raises the browser alert', async () => {
    const { racine, stable } = await nouvelle();
    const avant = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(avant);
    expect(avant.defaultPrevented).toBe(false);
    champ(racine, T.titre).saisir('Crêpes');
    await stable();
    const apres = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(apres);
    expect(apres.defaultPrevented).toBe(true);
  });

  it('opening the form abandons an earlier save (reset), and a save finishing after leaving does nothing', async () => {
    const { racine, facade, router, remplir, enregistrer, stable } = await nouvelle();
    expect(facade.appelsDe('reset')).toHaveLength(1);
    let fin!: (r: ReturnType<typeof recette>) => void;
    facade.reponseSave = () => new Promise((ok) => (fin = ok));
    await remplir();
    await enregistrer();
    // the person leaves while the save runs ("Quitter")
    const sortie = router.navigateByUrl('/ailleurs');
    await vi.waitFor(() => expect(dialogueOuvert(racine)).not.toBeNull());
    dialogue(racine).bouton(texte('formulaire.sortie.quitter')).appuyer();
    expect(await sortie).toBe(true);
    const navigation = vi.spyOn(router, 'navigate');
    fin(recette({ id: 12 }));
    await vi.waitFor(() => expect(facade.appelsDe('save')).toHaveLength(1));
    await stable();
    expect(navigation).not.toHaveBeenCalled();
    expect(router.url).toBe('/ailleurs');
  });
});

import { aBouton, bouton, chargementVisible, lien, messages } from '@app/ui-wrapper/testing';
import { texte } from '../../core/i18n/transloco-test';
import { ouvrir } from '../ecrans.testing';
import { ListeContainer } from './liste-container';

const resume = (id: number, titre: string, portions: number) => ({ id, titre, portions, modifieeLe: '' });

describe('Mes recettes (liste)', () => {
  it('loads the list on arrival and shows each recipe, in the API order, with its portions', async () => {
    const { facade, racine } = await ouvrir('/recettes', ListeContainer, {
      statutListe: 'success',
      liste: [resume(2, 'Tarte', 1), resume(1, 'Crêpes', 4)],
    });
    expect(facade.appelsDe('load')).toHaveLength(1);
    const cartes = [...racine.querySelectorAll('li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim());
    expect(cartes).toEqual(['Tarte 1 portion', 'Crêpes 4 portions']);
    expect(lien(racine, 'Tarte 1 portion').href()).toBe('/recettes/2');
    expect(lien(racine, texte('liste.nouvelle')).href()).toBe('/recettes/nouvelle');
    expect(racine.querySelector('h1')?.textContent).toContain(texte('liste.titre'));
  });

  it('shows a 120-character title whole', async () => {
    const long = 'Gâteau '.repeat(17).slice(0, 120);
    const { racine } = await ouvrir('/recettes', ListeContainer, { statutListe: 'success', liste: [resume(1, long, 2)] });
    expect(racine.querySelector('li')?.textContent).toContain(long);
  });

  it('empty: says so and offers one button, "Ajouter ma première recette"', async () => {
    const { racine } = await ouvrir('/recettes', ListeContainer, { statutListe: 'success', liste: [] });
    expect(racine.textContent).toContain(texte('liste.vide'));
    expect(lien(racine, texte('liste.ajouterPremiere')).href()).toBe('/recettes/nouvelle');
    expect(() => lien(racine, texte('liste.nouvelle'))).toThrow();
  });

  it('error: the message and "Réessayer", which loads again', async () => {
    const { facade, racine } = await ouvrir('/recettes', ListeContainer, { statutListe: 'error' });
    expect(messages(racine)[0].texte()).toContain(texte('liste.erreur'));
    expect(messages(racine)[0].role()).toBe('alert');
    bouton(racine, texte('commun.reessayer')).appuyer();
    expect(facade.appelsDe('load')).toHaveLength(2);
  });

  it('loading: shows the indicator only after 300 ms', async () => {
    const debut = performance.now();
    const { racine, harnais } = await ouvrir('/recettes', ListeContainer, { statutListe: 'loading' });
    expect(chargementVisible(racine)).toBe(false);
    await vi.waitFor(() => {
      harnais.fixture.detectChanges();
      expect(chargementVisible(racine)).toBe(true);
    });
    expect(performance.now() - debut).toBeGreaterThanOrEqual(300);
    expect(aBouton(racine, texte('commun.reessayer'))).toBe(false);
  });

  it('after "Réessayer" the focus goes to the heading, not to the page', async () => {
    const { facade, racine, stable } = await ouvrir('/recettes', ListeContainer, { statutListe: 'error' });
    const reessayer = bouton(racine, texte('commun.reessayer'));
    reessayer.element.focus();
    reessayer.appuyer();
    facade.statutListe.set('success');
    facade.liste.set([resume(1, 'Crêpes', 4)]);
    await stable();
    await vi.waitFor(() => expect(document.activeElement).toBe(racine.querySelector('h1')));
  });
});

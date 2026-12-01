import { appError } from './app-error';
import { echouee, enChargement, ressource, reussie } from './ressource';

describe('Ressource', () => {
  it('passes from idle to loading to success, keeping no error', () => {
    const r = enChargement(ressource<number[]>([]));
    expect(r).toEqual({ statut: 'loading', valeur: [], erreur: null });
    expect(reussie([1])).toEqual({ statut: 'success', valeur: [1], erreur: null });
  });

  it('attaches the error only to the error status and keeps the last value', () => {
    const erreur = appError(500, 'erreur_interne');
    const r = echouee(reussie([1]), erreur);
    expect(r).toEqual({ statut: 'error', valeur: [1], erreur });
    expect(enChargement(r).erreur).toBeNull();
  });
});

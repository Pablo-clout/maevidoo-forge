import { TestBed } from '@angular/core/testing';
import { appError } from '@app/shared-state/core';
import { RecettesStore } from './recettes.store';

describe('RecettesStore', () => {
  const creer = () => TestBed.configureTestingModule({ providers: [RecettesStore] }).inject(RecettesStore);
  const resume = (id: number) => ({ id, titre: `R${id}`, portions: 2, modifieeLe: '' });

  it('moves the list through its statuses, one at a time', () => {
    const store = creer();
    expect(store.liste().statut).toBe('idle');
    store.demarrer('liste');
    expect(store.liste()).toEqual({ statut: 'loading', valeur: [], erreur: null });
    store.reussir('liste', [resume(1)]);
    expect(store.liste()).toEqual({ statut: 'success', valeur: [resume(1)], erreur: null });
    store.echouer('liste', appError(0));
    expect(store.liste()).toEqual({ statut: 'error', valeur: [resume(1)], erreur: appError(0) });
  });

  it('removes a recipe from the list and forgets the opened one', () => {
    const store = creer();
    store.reussir('liste', [resume(1), resume(2)]);
    store.retirerDeLaListe(1);
    expect(store.liste().valeur).toEqual([resume(2)]);
    store.reussir('suppression', null);
    store.oublierRecette();
    expect(store.suppression().statut).toBe('idle');
    expect(store.recetteOuverte()).toBeNull();
  });
});

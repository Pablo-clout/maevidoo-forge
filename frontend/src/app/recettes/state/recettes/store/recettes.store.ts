import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { AppError, Ressource, echouee, enChargement, ressource, reussie } from '@app/shared-state/core';
import { Recette, RecetteResume } from '../model/recettes.model';

/** One status per resource: the list, the recipe opened, the last save, the last removal. */
export interface RecettesState {
  liste: Ressource<readonly RecetteResume[]>;
  recette: Ressource<Recette | null>;
  enregistrement: Ressource<Recette | null>;
  suppression: Ressource<null>;
}

type Cle = keyof RecettesState;

const initial: RecettesState = {
  liste: ressource<readonly RecetteResume[]>([]),
  recette: ressource<Recette | null>(null),
  enregistrement: ressource<Recette | null>(null),
  suppression: ressource<null>(null),
};

/** Reactive state of the recettes domain — the only file that knows the state library. */
export const RecettesStore = signalStore(
  withState(initial),
  withComputed((store) => ({
    /** The recipe opened, once loaded. */
    recetteOuverte: computed(() => store.recette().valeur),
  })),
  withMethods((store) => ({
    /** Marks a resource as loading (keeps its last value). */
    demarrer<K extends Cle>(cle: K): void {
      patchState(store, (etat) => ({ [cle]: enChargement(etat[cle] as Ressource<unknown>) }) as Partial<RecettesState>);
    },
    /** Marks a resource as loaded with this value. */
    reussir<K extends Cle>(cle: K, valeur: RecettesState[K]['valeur']): void {
      patchState(store, { [cle]: reussie(valeur) } as Partial<RecettesState>);
    },
    /** Marks a resource as failed (keeps its last value). */
    echouer<K extends Cle>(cle: K, erreur: AppError): void {
      patchState(store, (etat) => ({ [cle]: echouee(etat[cle] as Ressource<unknown>, erreur) }) as Partial<RecettesState>);
    },
    /** Forgets the recipe opened and the outcome of the last save and removal. */
    oublierRecette(): void {
      patchState(store, { recette: initial.recette, enregistrement: initial.enregistrement, suppression: initial.suppression });
    },
    /** Removes a recipe from the list without reloading it. */
    retirerDeLaListe(id: number): void {
      patchState(store, (etat) => ({ liste: { ...etat.liste, valeur: etat.liste.valeur.filter((r) => r.id !== id) } }));
    },
    reset(): void {
      patchState(store, initial);
    },
  })),
);

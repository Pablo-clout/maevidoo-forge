import { Injectable, computed, inject } from '@angular/core';
import { AppError, DernierGagnant, appError } from '@app/shared-state/core';
import { RecettesRepository } from '../data/recettes.repository';
import { Recette, RecetteSaisie } from '../model/recettes.model';
import { RecettesStore } from '../store/recettes.store';
import { CibleModification, RecettesFacade } from './recettes.facade';

/** Coordination of the recettes domain: calls the repository, hands the outcome to the store. */
@Injectable()
export class RecettesFacadeImpl extends RecettesFacade {
  private readonly store = inject(RecettesStore);
  private readonly repository = inject(RecettesRepository);
  private readonly requeteListe = new DernierGagnant();
  private readonly requeteRecette = new DernierGagnant();

  readonly liste = computed(() => this.store.liste().valeur);
  readonly statutListe = computed(() => this.store.liste().statut);
  readonly recette = this.store.recetteOuverte;
  readonly statutRecette = computed(() => this.store.recette().statut);
  readonly erreurRecette = computed(() => this.store.recette().erreur);
  readonly statutEnregistrement = computed(() => this.store.enregistrement().statut);
  readonly erreurEnregistrement = computed(() => this.store.enregistrement().erreur);
  readonly statutSuppression = computed(() => this.store.suppression().statut);
  readonly erreurSuppression = computed(() => this.store.suppression().erreur);

  load(): void {
    const signal = this.requeteListe.suivant();
    this.store.demarrer('liste');
    this.repository.lister(signal).then(
      (recettes) => !signal.aborted && this.store.reussir('liste', recettes),
      (erreur: AppError) => !signal.aborted && this.store.echouer('liste', erreur),
    );
  }

  select(id: number): void {
    const signal = this.requeteRecette.suivant();
    this.store.oublierRecette();
    this.store.demarrer('recette');
    if (!Number.isSafeInteger(id) || id < 1) {
      this.store.echouer('recette', appError(404, 'recette_introuvable'));
      return;
    }
    this.repository.lire(id, signal).then(
      (recette) => !signal.aborted && this.store.reussir('recette', recette),
      (erreur: AppError) => !signal.aborted && this.store.echouer('recette', erreur),
    );
  }

  async save(saisie: RecetteSaisie, cible?: CibleModification): Promise<Recette | null> {
    if (this.store.enregistrement().statut === 'loading') return null;
    this.store.demarrer('enregistrement');
    try {
      const recette = cible
        ? await this.repository.modifier(cible.id, saisie, cible.version)
        : await this.repository.creer(saisie);
      this.store.reussir('enregistrement', recette);
      this.store.reussir('recette', recette);
      return recette;
    } catch (erreur) {
      this.store.echouer('enregistrement', erreur as AppError);
      return null;
    }
  }

  async remove(id: number): Promise<boolean> {
    if (this.store.suppression().statut === 'loading') return false;
    this.store.demarrer('suppression');
    try {
      await this.repository.supprimer(id);
    } catch (erreur) {
      if ((erreur as AppError).status !== 404) {
        this.store.echouer('suppression', erreur as AppError);
        return false;
      }
      // 404: someone removed it already — the outcome the person asked for.
    }
    this.store.reussir('suppression', null);
    this.store.retirerDeLaListe(id);
    return true;
  }

  reset(): void {
    this.requeteListe.annuler();
    this.requeteRecette.annuler();
    this.store.reset();
  }
}

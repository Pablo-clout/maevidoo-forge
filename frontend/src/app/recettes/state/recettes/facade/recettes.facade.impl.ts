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
  /**
   * Bumped by `select` and `reset` (a screen opening): a save or removal started before it is
   * abandoned — its outcome is not written into the state, and it no longer blocks a new one.
   */
  private generation = 0;
  private enregistrementEnCours: number | null = null;
  private suppressionEnCours: number | null = null;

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
    this.generation++;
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
    const generation = this.generation;
    if (this.enregistrementEnCours === generation) return null;
    this.enregistrementEnCours = generation;
    this.store.demarrer('enregistrement');
    try {
      const recette = cible
        ? await this.repository.modifier(cible.id, saisie, cible.version)
        : await this.repository.creer(saisie);
      if (generation !== this.generation) return null;
      this.store.reussir('enregistrement', recette);
      this.store.reussir('recette', recette);
      return recette;
    } catch (erreur) {
      if (generation !== this.generation) return null;
      this.store.echouer('enregistrement', erreur as AppError);
      return null;
    } finally {
      if (this.enregistrementEnCours === generation) this.enregistrementEnCours = null;
    }
  }

  async remove(id: number): Promise<boolean> {
    const generation = this.generation;
    if (this.suppressionEnCours === generation) return false;
    this.suppressionEnCours = generation;
    this.store.demarrer('suppression');
    try {
      await this.repository.supprimer(id);
    } catch (erreur) {
      if ((erreur as AppError).status !== 404) {
        if (generation === this.generation) this.store.echouer('suppression', erreur as AppError);
        return false;
      }
      // 404: someone removed it already — the outcome the person asked for.
    } finally {
      if (this.suppressionEnCours === generation) this.suppressionEnCours = null;
    }
    this.store.retirerDeLaListe(id);
    if (generation !== this.generation) return false;
    this.store.reussir('suppression', null);
    return true;
  }

  reset(): void {
    this.generation++;
    this.requeteListe.annuler();
    this.requeteRecette.annuler();
    this.store.reset();
  }
}

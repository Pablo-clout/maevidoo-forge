import { signal } from '@angular/core';
import { AppError, Statut } from '@app/shared-state/core';
import { CibleModification, RecettesFacade } from '../facade/recettes.facade';
import { Recette, RecetteResume, RecetteSaisie } from '../model/recettes.model';

/** Initial state of the mock facade; every field optional. */
export interface RecettesMockState {
  liste: readonly RecetteResume[];
  statutListe: Statut;
  recette: Recette | null;
  statutRecette: Statut;
  erreurRecette: AppError | null;
  statutEnregistrement: Statut;
  erreurEnregistrement: AppError | null;
  statutSuppression: Statut;
  erreurSuppression: AppError | null;
}

/**
 * Deterministic mock of RecettesFacade for container specs: plain writable signals (set them to put
 * the screen in a state) and intentions that record their calls. `save` and `remove` resolve with
 * what `reponseSave` / `reponseRemove` hold.
 */
export class RecettesFacadeMock extends RecettesFacade {
  readonly liste;
  readonly statutListe;
  readonly recette;
  readonly statutRecette;
  readonly erreurRecette;
  readonly statutEnregistrement;
  readonly erreurEnregistrement;
  readonly statutSuppression;
  readonly erreurSuppression;

  readonly appels: { intention: string; args: unknown[] }[] = [];
  reponseSave: () => Promise<Recette | null> = async () => null;
  reponseRemove: () => Promise<boolean> = async () => true;

  constructor(etat: Partial<RecettesMockState> = {}) {
    super();
    this.liste = signal<readonly RecetteResume[]>(etat.liste ?? []);
    this.statutListe = signal<Statut>(etat.statutListe ?? 'idle');
    this.recette = signal<Recette | null>(etat.recette ?? null);
    this.statutRecette = signal<Statut>(etat.statutRecette ?? 'idle');
    this.erreurRecette = signal<AppError | null>(etat.erreurRecette ?? null);
    this.statutEnregistrement = signal<Statut>(etat.statutEnregistrement ?? 'idle');
    this.erreurEnregistrement = signal<AppError | null>(etat.erreurEnregistrement ?? null);
    this.statutSuppression = signal<Statut>(etat.statutSuppression ?? 'idle');
    this.erreurSuppression = signal<AppError | null>(etat.erreurSuppression ?? null);
  }

  /** The calls made to one intention, in order. */
  appelsDe(intention: string): unknown[][] {
    return this.appels.filter((a) => a.intention === intention).map((a) => a.args);
  }

  load(): void {
    this.appels.push({ intention: 'load', args: [] });
  }

  select(id: number): void {
    this.appels.push({ intention: 'select', args: [id] });
  }

  save(saisie: RecetteSaisie, cible?: CibleModification): Promise<Recette | null> {
    this.appels.push({ intention: 'save', args: cible ? [saisie, cible] : [saisie] });
    return this.reponseSave();
  }

  remove(id: number): Promise<boolean> {
    this.appels.push({ intention: 'remove', args: [id] });
    return this.reponseRemove();
  }

  reset(): void {
    this.appels.push({ intention: 'reset', args: [] });
  }
}

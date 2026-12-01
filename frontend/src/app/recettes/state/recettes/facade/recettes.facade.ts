import { Signal } from '@angular/core';
import { AppError, Statut } from '@app/shared-state/core';
import { Recette, RecetteResume, RecetteSaisie } from '../model/recettes.model';

/** What a change needs to name: the recipe and the version that was read (optimistic lock). */
export interface CibleModification {
  readonly id: number;
  readonly version: number;
}

/**
 * Public contract of the recettes domain: read-only signals and intentions. Screens inject this
 * abstract class (it is also the injection token), never the store nor the repository.
 */
export abstract class RecettesFacade {
  /** The recipes, in the API's order. */
  abstract readonly liste: Signal<readonly RecetteResume[]>;
  abstract readonly statutListe: Signal<Statut>;
  /** The recipe opened by `select`, or null. */
  abstract readonly recette: Signal<Recette | null>;
  abstract readonly statutRecette: Signal<Statut>;
  abstract readonly erreurRecette: Signal<AppError | null>;
  abstract readonly statutEnregistrement: Signal<Statut>;
  abstract readonly erreurEnregistrement: Signal<AppError | null>;
  abstract readonly statutSuppression: Signal<Statut>;
  abstract readonly erreurSuppression: Signal<AppError | null>;

  /** Loads the list (a new call replaces the one in flight). */
  abstract load(): void;
  /** Opens a recipe by id; an id that is not a whole number is reported as not found (404). */
  abstract select(id: number): void;
  /**
   * Creates the recipe, or changes it when `cible` is given. Resolves with the recipe saved, or
   * null when it failed (see `erreurEnregistrement`), a save of the same screen was already running
   * (no double send), or a screen opened since (`select`, `reset`) abandoned it.
   */
  abstract save(saisie: RecetteSaisie, cible?: CibleModification): Promise<Recette | null>;
  /**
   * Removes a recipe. Resolves true when it is gone (a 404 counts as gone), false when it failed
   * (see `erreurSuppression`) or a removal was already running.
   */
  abstract remove(id: number): Promise<boolean>;
  /**
   * Forgets everything (back to the initial state). A save or removal still running is abandoned:
   * its outcome is ignored and it no longer blocks a new one. A new form calls it when it opens.
   */
  abstract reset(): void;
}

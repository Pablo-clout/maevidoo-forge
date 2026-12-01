import { CanDeactivateFn } from '@angular/router';

/** A screen holding a form the person may leave with changes not saved. */
export interface EcranAvecSaisie {
  /** Whether leaving now would lose what was typed. */
  aDesModifications(): boolean;
  /** Asks "Quitter sans enregistrer ?" and resolves true when the person chooses to leave. */
  confirmerSortie(): Promise<boolean>;
}

/** Leaving a form with changes (link, back button, Annuler) asks first; nothing typed is lost. */
export const gardeSaisie: CanDeactivateFn<EcranAvecSaisie> = (ecran) =>
  !ecran.aDesModifications() || ecran.confirmerSortie();

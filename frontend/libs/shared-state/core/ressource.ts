import { AppError } from './app-error';

/** The status of one async resource: never "loading and failed at once". */
export type Statut = 'idle' | 'loading' | 'success' | 'error';

/**
 * One async resource of a store: its value, its status, and the error attached only to `error`.
 * Use the functions below to move it from one status to the next.
 */
export type Ressource<T> =
  | { readonly statut: 'idle' | 'loading' | 'success'; readonly valeur: T; readonly erreur: null }
  | { readonly statut: 'error'; readonly valeur: T; readonly erreur: AppError };

/** A resource that has not been asked for yet. */
export function ressource<T>(valeur: T): Ressource<T> {
  return { statut: 'idle', valeur, erreur: null };
}

/** Loading; keeps the last value (a retry does not blank the screen). */
export function enChargement<T>(r: Ressource<T>): Ressource<T> {
  return { statut: 'loading', valeur: r.valeur, erreur: null };
}

/** Loaded with this value. */
export function reussie<T>(valeur: T): Ressource<T> {
  return { statut: 'success', valeur, erreur: null };
}

/** Failed; keeps the last value. */
export function echouee<T>(r: Ressource<T>, erreur: AppError): Ressource<T> {
  return { statut: 'error', valeur: r.valeur, erreur };
}

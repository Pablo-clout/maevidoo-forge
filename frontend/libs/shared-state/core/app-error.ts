/** One field error as the API reports it: `champ` = "titre", "ingredients[2].nom"…; `code` = a stable code. */
export interface ErreurDeChamp {
  readonly champ: string;
  readonly code: string;
}

/**
 * The project's error model: what a repository turns any transport failure into.
 * Decisions are taken on `status` alone (0 = no readable answer: network down, 502/504 of the dev
 * proxy); `code` and `champs` only choose which message the screen shows. The server's own texts
 * (`message`, `title`, `detail`) are never carried: the front shows its own (Transloco keys).
 */
export interface AppError {
  readonly status: number;
  /** The `code` of the error body when it is readable JSON (`version_perimee`…), else null. */
  readonly code: string | null;
  /** The field errors of a 400, empty otherwise. */
  readonly champs: readonly ErreurDeChamp[];
}

/** Builds an AppError; `status` 0 means no readable answer. */
export function appError(status: number, code: string | null = null, champs: readonly ErreurDeChamp[] = []): AppError {
  return { status, code, champs };
}

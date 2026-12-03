/** The HTTP statuses the screens decide on; `NoAnswer` = no readable answer (network down, proxy 502/504). */
export const HttpStatus = {
  NoAnswer: 0,
  BadRequest: 400,
  NotFound: 404,
  Conflict: 409,
} as const;

/** One field error as the API reports it: `field` = "title", "ingredients[2].name"…; `code` = a stable code. */
export interface FieldErrorOf {
  readonly field: string;
  readonly code: string;
}

/**
 * The project's error model: what a repository turns any transport failure into.
 * Decisions are taken on `status` alone (0 = no readable answer: network down, 502/504 of the dev
 * proxy); `code` and `fields` only choose which message the screen shows. The server's own texts
 * (`message`, `title`, `detail`) are never carried: the front shows its own (Transloco keys).
 */
export interface AppError {
  readonly status: number;
  /** The `code` of the error body when it is readable JSON (`stale_version`…), else null. */
  readonly code: string | null;
  /** The field errors of a 400, empty otherwise. */
  readonly fields: readonly FieldErrorOf[];
}

/** Builds an AppError; `status` 0 means no readable answer. */
export function appError(status: number, code: string | null = null, fields: readonly FieldErrorOf[] = []): AppError {
  return { status, code, fields };
}

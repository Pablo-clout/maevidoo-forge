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

/** The `code` of an AppError made of a 200 answer that is not the contract's shape. */
export const MALFORMED_ANSWER = 'malformed_answer';

/**
 * The one rule for a 200 answer the app cannot read (not the contract's shape): it is logged once to
 * the console — what was asked and what came, for whoever investigates a contract broken between the
 * front and the API — and becomes a server fault, 500 `malformed_answer`, never "no answer" (0).
 * A repository calls it where its mapper or shape check refuses the answer, and rejects with it.
 */
export function malformedAnswer(request: string, answer: unknown): AppError {
  console.error(`${request}: the answer is not the one of the contract`, answer);
  return appError(500, MALFORMED_ANSWER);
}

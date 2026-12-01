// Models of the recettes domain — what facades and views see. Pure types: no Angular, no library.
// Same field names as the API contract (T01 § Shared shapes), but separate from the DTOs of data/.

/** One line of the recipe list. */
export interface RecetteResume {
  readonly id: number;
  readonly titre: string;
  readonly portions: number;
  readonly modifieeLe: string;
}

/** An ingredient: `nom` is required; `quantite` and `unite` may be absent (null). */
export interface Ingredient {
  readonly quantite: number | null;
  readonly unite: string | null;
  readonly nom: string;
}

export interface Etape {
  readonly texte: string;
}

/** A whole recipe, as read. `version` is the optimistic lock sent back with a change. */
export interface Recette {
  readonly id: number;
  readonly titre: string;
  readonly portions: number;
  readonly ingredients: readonly Ingredient[];
  readonly etapes: readonly Etape[];
  readonly version: number;
  readonly creeeLe: string;
  readonly modifieeLe: string;
}

/** What is sent to create a recipe (already trimmed, empty lines removed, checked). */
export interface RecetteSaisie {
  readonly titre: string;
  readonly portions: number;
  readonly ingredients: readonly Ingredient[];
  readonly etapes: readonly Etape[];
}

/** Limits shared with the API (T01 § Shared shapes) — lengths in UTF-16 units, after trimming. */
export const LIMITES = {
  titre: 120,
  portionsMin: 1,
  portionsMax: 100,
  lignesMax: 100,
  nom: 120,
  unite: 20,
  quantiteMax: 1_000_000,
  quantiteDecimales: 3,
  etape: 2000,
} as const;

/** Portions of a new recipe. */
export const PORTIONS_PAR_DEFAUT = 4;

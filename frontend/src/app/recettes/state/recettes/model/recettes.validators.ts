// Form rules of a recipe: from what the person typed (a draft) to what is sent (RecetteSaisie),
// with the same limits as the API. Pure functions, no Angular.
import { Ingredient, LIMITES, Recette, RecetteSaisie } from './recettes.model';

/** One ingredient line as typed: three texts. */
export interface LigneIngredient {
  readonly quantite: string;
  readonly unite: string;
  readonly nom: string;
}

/** The form as typed. Rows are in display order. */
export interface BrouillonRecette {
  readonly titre: string;
  readonly portions: string;
  readonly ingredients: readonly LigneIngredient[];
  readonly etapes: readonly string[];
}

/** Stable error codes — the same as the API's `erreurs[].code`. */
export type CodeErreur =
  | 'obligatoire'
  | 'trop_long'
  | 'hors_limites'
  | 'trop_de_decimales'
  | 'liste_vide'
  | 'liste_trop_longue'
  | 'format'
  | 'conflit';

/**
 * A field error on the rows **as displayed**: `champ` = "titre", "portions", "ingredients",
 * "etapes", "ingredients[2].nom", "etapes[0].texte" — the index is the row the person sees.
 */
export interface ErreurSaisie {
  readonly champ: string;
  readonly code: string;
}

/** For each index sent to the API, the displayed row it came from (empty rows are not sent). */
export interface Correspondance {
  readonly ingredients: readonly number[];
  readonly etapes: readonly number[];
}

export type ResultatValidation =
  | { readonly valide: true; readonly saisie: RecetteSaisie; readonly correspondance: Correspondance }
  | { readonly valide: false; readonly erreurs: readonly ErreurSaisie[] };

const QUANTITE = /^(\d+([.,]\d*)?|[.,]\d+)$/;

/** Reads a typed quantity ("0,5" or "0.5"); empty → null. */
export function lireQuantite(texte: string): { valeur: number | null } | { code: CodeErreur } {
  const brut = texte.trim();
  if (brut === '') return { valeur: null };
  if (!QUANTITE.test(brut)) return { code: 'format' };
  const normal = brut.replace(',', '.');
  const decimales = (normal.split('.')[1] ?? '').replace(/0+$/, '');
  if (decimales.length > LIMITES.quantiteDecimales) return { code: 'trop_de_decimales' };
  const valeur = Number(normal);
  if (!(valeur > 0) || valeur > LIMITES.quantiteMax) return { code: 'hors_limites' };
  // rounded to 3 decimals, as the contract asks (and never in exponent notation once serialised)
  return { valeur: Math.round(valeur * 1000) / 1000 };
}

/** Reads typed portions: a whole number from 1 to 100. */
export function lirePortions(texte: string): { valeur: number } | { code: CodeErreur } {
  const brut = texte.trim();
  if (brut === '') return { code: 'obligatoire' };
  if (!/^\d+$/.test(brut)) return { code: 'format' };
  const valeur = Number(brut);
  if (valeur < LIMITES.portionsMin || valeur > LIMITES.portionsMax) return { code: 'hors_limites' };
  return { valeur };
}

const estVide = (l: LigneIngredient) => !l.quantite.trim() && !l.unite.trim() && !l.nom.trim();

/**
 * Checks a draft against the API's limits. Texts are trimmed first (as the API does); a row left
 * entirely empty is ignored. Errors come in display order (the first one is where focus goes).
 */
export function validerSaisie(brouillon: BrouillonRecette): ResultatValidation {
  const erreurs: ErreurSaisie[] = [];
  const titre = brouillon.titre.trim();
  if (!titre) erreurs.push({ champ: 'titre', code: 'obligatoire' });
  else if (titre.length > LIMITES.titre) erreurs.push({ champ: 'titre', code: 'trop_long' });

  const portions = lirePortions(brouillon.portions);
  if ('code' in portions) erreurs.push({ champ: 'portions', code: portions.code });

  const ingredients: Ingredient[] = [];
  const lignesIngredients: number[] = [];
  brouillon.ingredients.forEach((ligne, i) => {
    if (estVide(ligne)) return;
    const quantite = lireQuantite(ligne.quantite);
    if ('code' in quantite) erreurs.push({ champ: `ingredients[${i}].quantite`, code: quantite.code });
    const unite = ligne.unite.trim();
    if (unite.length > LIMITES.unite) erreurs.push({ champ: `ingredients[${i}].unite`, code: 'trop_long' });
    const nom = ligne.nom.trim();
    if (!nom) erreurs.push({ champ: `ingredients[${i}].nom`, code: 'obligatoire' });
    else if (nom.length > LIMITES.nom) erreurs.push({ champ: `ingredients[${i}].nom`, code: 'trop_long' });
    ingredients.push({ quantite: 'valeur' in quantite ? quantite.valeur : null, unite: unite || null, nom });
    lignesIngredients.push(i);
  });
  if (ingredients.length === 0) erreurs.push({ champ: 'ingredients', code: 'liste_vide' });
  else if (ingredients.length > LIMITES.lignesMax) erreurs.push({ champ: 'ingredients', code: 'liste_trop_longue' });

  const etapes: { texte: string }[] = [];
  const lignesEtapes: number[] = [];
  brouillon.etapes.forEach((brut, i) => {
    const texte = brut.trim();
    if (!texte) return;
    if (texte.length > LIMITES.etape) erreurs.push({ champ: `etapes[${i}].texte`, code: 'trop_long' });
    etapes.push({ texte });
    lignesEtapes.push(i);
  });
  if (etapes.length === 0) erreurs.push({ champ: 'etapes', code: 'liste_vide' });
  else if (etapes.length > LIMITES.lignesMax) erreurs.push({ champ: 'etapes', code: 'liste_trop_longue' });

  if (erreurs.length > 0) return { valide: false, erreurs };
  return {
    valide: true,
    saisie: { titre, portions: (portions as { valeur: number }).valeur, ingredients, etapes },
    correspondance: { ingredients: lignesIngredients, etapes: lignesEtapes },
  };
}

/**
 * Moves the server's field errors (indexes of the arrays **sent**) onto the rows displayed, so a
 * 400 shows under the row the person sees even when empty rows were left out before sending.
 */
export function versLignesAffichees(erreurs: readonly ErreurSaisie[], correspondance: Correspondance): ErreurSaisie[] {
  return erreurs.map(({ champ, code }) => ({
    code,
    champ: champ.replace(/^(ingredients|etapes)\[(\d+)\]/, (tout, liste: 'ingredients' | 'etapes', i: string) => {
      const affichee = correspondance[liste][Number(i)];
      return affichee === undefined ? tout : `${liste}[${affichee}]`;
    }),
  }));
}

/** A quantity as a French reader writes it: "0,5", "1 000 000". */
export function formaterQuantite(quantite: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: LIMITES.quantiteDecimales }).format(quantite);
}

/** "200 g farine": quantity and unit left out when absent. */
export function formaterIngredient(ingredient: Ingredient): string {
  return [ingredient.quantite === null ? '' : formaterQuantite(ingredient.quantite), ingredient.unite ?? '', ingredient.nom]
    .filter((partie) => partie !== '')
    .join(' ');
}

/** An empty ingredient row. */
export const LIGNE_INGREDIENT_VIDE: LigneIngredient = { quantite: '', unite: '', nom: '' };

/** The draft of a recipe being changed: what is stored, as texts (decimal comma). */
export function versBrouillon(recette: Recette): BrouillonRecette {
  return {
    titre: recette.titre,
    portions: String(recette.portions),
    ingredients: recette.ingredients.map((i) => ({
      quantite: i.quantite === null ? '' : String(i.quantite).replace('.', ','),
      unite: i.unite ?? '',
      nom: i.nom,
    })),
    etapes: recette.etapes.map((e) => e.texte),
  };
}

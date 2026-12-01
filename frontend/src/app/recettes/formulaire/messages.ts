import { AppError } from '@app/shared-state/core';
import { ErreurSaisie, LIMITES, formaterQuantite } from '../state/recettes';

/** A text to show: a Transloco key and its parameters. */
export interface Texte {
  readonly cle: string;
  readonly params?: Record<string, string | number>;
}

/** Parameters of each error code, by field ("ingredients[2].nom" → the `nom` limits). */
function parametres(champ: string, code: string): Record<string, string | number> {
  const nomChamp = champ.replace(/^.*\./, '').replace(/\[\d+\]$/, '');
  const max: Record<string, number> = { titre: LIMITES.titre, nom: LIMITES.nom, unite: LIMITES.unite, texte: LIMITES.etape };
  switch (code) {
    case 'trop_long':
      return { max: formaterQuantite(max[nomChamp] ?? 0) };
    case 'hors_limites':
      return nomChamp === 'portions'
        ? { min: LIMITES.portionsMin, max: LIMITES.portionsMax }
        : { min: formaterQuantite(0.001), max: formaterQuantite(LIMITES.quantiteMax) };
    case 'trop_de_decimales':
      return { max: LIMITES.quantiteDecimales };
    case 'format':
      return { exemple: nomChamp === 'portions' ? '4' : formaterQuantite(0.5) };
    case 'liste_vide':
      return { quoi: champ === 'ingredients' ? 'formulaire.auMoins.ingredient' : 'formulaire.auMoins.etape' };
    case 'liste_trop_longue':
      return { max: LIMITES.lignesMax };
    default:
      return {};
  }
}

/**
 * The message under a field, from its error code (`erreurs.<code>` of fr.json) — never the
 * server's text. `params.quoi`, when present, is itself a key the view translates first.
 */
export function messageDeChamp(erreur: ErreurSaisie): Texte {
  return { cle: `erreurs.${erreur.code}`, params: parametres(erreur.champ, erreur.code) };
}

/**
 * The message of a failed save, decided on the status (0, 502, 504: no readable body), the text
 * chosen by the error's `code` when readable: 409 → modified elsewhere, 404 → deleted meanwhile,
 * 400 → the fields say it (a general line only when no field can), anything else → failed, kept.
 */
export function messageEnregistrement(erreur: AppError, champsAffiches: boolean): Texte | null {
  if (erreur.status === 409) return { cle: 'erreurs.version_perimee' };
  if (erreur.status === 404) return { cle: 'erreurs.recette_introuvable' };
  if (erreur.status === 400) {
    if (champsAffiches) return null;
    return { cle: erreur.code === 'requete_illisible' ? 'erreurs.requete_illisible' : 'erreurs.saisie_invalide' };
  }
  return { cle: 'erreurs.erreur_interne' };
}

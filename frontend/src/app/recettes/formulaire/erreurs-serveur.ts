import { AppError } from '@app/shared-state/core';
import { ErreurSaisie } from '../state/recettes';

const CHAMP_DU_FORMULAIRE = /^(titre|portions|ingredients|etapes)(\[\d+\]\.(quantite|unite|nom|texte))?$/;

/** The field errors of a 400 that a field of the form can show (indexes as sent). */
export function erreursDeChamps(erreur: AppError): ErreurSaisie[] {
  if (erreur.status !== 400) return [];
  return erreur.champs.filter((c) => CHAMP_DU_FORMULAIRE.test(c.champ)).map((c) => ({ champ: c.champ, code: c.code }));
}

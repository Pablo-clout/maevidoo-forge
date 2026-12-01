import { HttpErrorResponse } from '@angular/common/http';
import { AppError, ErreurDeChamp, appError } from '@app/shared-state/core';
import { Recette, RecetteResume, RecetteSaisie } from '../model/recettes.model';
import { RecetteDto, RecetteResumeDto, RecetteSaisieDto } from './recettes.dto';

export function versResume(dto: RecetteResumeDto): RecetteResume {
  return { id: dto.id, titre: dto.titre, portions: dto.portions, modifieeLe: dto.modifieeLe };
}

export function versRecette(dto: RecetteDto): Recette {
  return {
    id: dto.id,
    titre: dto.titre,
    portions: dto.portions,
    ingredients: dto.ingredients.map((i) => ({ quantite: i.quantite, unite: i.unite, nom: i.nom })),
    etapes: dto.etapes.map((e) => ({ texte: e.texte })),
    version: dto.version,
    creeeLe: dto.creeeLe,
    modifieeLe: dto.modifieeLe,
  };
}

export function versSaisieDto(saisie: RecetteSaisie): RecetteSaisieDto {
  return {
    titre: saisie.titre,
    portions: saisie.portions,
    ingredients: saisie.ingredients.map((i) => ({ quantite: i.quantite, unite: i.unite, nom: i.nom })),
    etapes: saisie.etapes.map((e) => ({ texte: e.texte })),
  };
}

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Any transport failure → the project's error model. `status` 0 = no answer (network); a body that
 * is not the contract's JSON (the dev proxy's 502/504 in plain text) leaves `code` null.
 */
export function versAppError(erreur: unknown): AppError {
  if (!(erreur instanceof HttpErrorResponse)) return appError(0);
  const corps = erreur.error;
  if (!estObjet(corps) || typeof corps['code'] !== 'string') return appError(erreur.status);
  const champs: ErreurDeChamp[] = Array.isArray(corps['erreurs'])
    ? corps['erreurs']
        .filter((e): e is Record<string, unknown> => estObjet(e) && typeof e['champ'] === 'string' && typeof e['code'] === 'string')
        .map((e) => ({ champ: e['champ'] as string, code: e['code'] as string }))
    : [];
  return appError(erreur.status, corps['code'], champs);
}

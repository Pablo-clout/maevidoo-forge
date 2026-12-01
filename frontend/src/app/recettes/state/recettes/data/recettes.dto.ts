// DTOs of the HTTP contract `/api/recettes` (epics/planned/recettes/T01/task.md § Shared shapes),
// written by hand. They never leave data/: the mapper turns them into models.

export interface RecetteResumeDto {
  id: number;
  titre: string;
  portions: number;
  modifieeLe: string;
}

export interface IngredientDto {
  quantite: number | null;
  unite: string | null;
  nom: string;
}

export interface EtapeDto {
  texte: string;
}

export interface RecetteDto {
  id: number;
  titre: string;
  portions: number;
  ingredients: IngredientDto[];
  etapes: EtapeDto[];
  version: number;
  creeeLe: string;
  modifieeLe: string;
}

export interface RecetteSaisieDto {
  titre: string;
  portions: number;
  ingredients: IngredientDto[];
  etapes: EtapeDto[];
}

export interface RecetteModificationDto extends RecetteSaisieDto {
  version: number;
}

/** RFC 9457 problem body. Only `code` and `erreurs[].champ|code` are read; texts never are. */
export interface ErreurDto {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code: string;
  erreurs?: { champ: string; code: string; message: string }[];
}

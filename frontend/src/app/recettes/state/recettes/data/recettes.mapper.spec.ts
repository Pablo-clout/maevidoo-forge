import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { versAppError, versSaisieDto } from './recettes.mapper';

const reponse = (status: number, error: unknown) =>
  new HttpErrorResponse({ status, error, headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }) });

describe('versAppError', () => {
  it('keeps status, code and field codes, never the server texts', () => {
    const e = versAppError(
      reponse(400, {
        type: 'about:blank', title: 'Requête invalide', status: 400, code: 'saisie_invalide',
        erreurs: [{ champ: 'ingredients[0].nom', code: 'obligatoire', message: 'Le nom est obligatoire.' }],
      }),
    );
    expect(e).toEqual({ status: 400, code: 'saisie_invalide', champs: [{ champ: 'ingredients[0].nom', code: 'obligatoire' }] });
  });

  it('a plain-text body (proxy 502/504) or no answer: status only', () => {
    expect(versAppError(reponse(502, 'Error occurred while trying to proxy'))).toEqual({ status: 502, code: null, champs: [] });
    expect(versAppError(reponse(0, new ProgressEvent('error')))).toEqual({ status: 0, code: null, champs: [] });
    expect(versAppError(new Error('aborted'))).toEqual({ status: 0, code: null, champs: [] });
  });
});

describe('versSaisieDto', () => {
  it('sends the contract fields only', () => {
    expect(versSaisieDto({ titre: 'T', portions: 2, ingredients: [{ quantite: 0.5, unite: null, nom: 'lait' }], etapes: [{ texte: 'a' }] })).toEqual({
      titre: 'T', portions: 2, ingredients: [{ quantite: 0.5, unite: null, nom: 'lait' }], etapes: [{ texte: 'a' }],
    });
  });
});

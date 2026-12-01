import {
  BrouillonRecette,
  formaterIngredient,
  lireQuantite,
  validerSaisie,
  versBrouillon,
  versLignesAffichees,
} from './recettes.validators';

const brouillon = (partiel: Partial<BrouillonRecette> = {}): BrouillonRecette => ({
  titre: 'Crêpes',
  portions: '4',
  ingredients: [{ quantite: '200', unite: 'g', nom: 'farine' }],
  etapes: ['Mélanger.'],
  ...partiel,
});
const erreurs = (b: BrouillonRecette) => {
  const r = validerSaisie(b);
  return r.valide ? [] : r.erreurs;
};
const x = (n: number) => 'x'.repeat(n);

describe('validerSaisie', () => {
  it('accepts a full recipe and trims every text', () => {
    const r = validerSaisie(
      brouillon({ titre: '  Crêpes ', ingredients: [{ quantite: ' 0,5 ', unite: ' l ', nom: ' lait ' }], etapes: ['  Cuire.\nServir.  '] }),
    );
    expect(r).toEqual({
      valide: true,
      saisie: { titre: 'Crêpes', portions: 4, ingredients: [{ quantite: 0.5, unite: 'l', nom: 'lait' }], etapes: [{ texte: 'Cuire.\nServir.' }] },
      correspondance: { ingredients: [0], etapes: [0] },
    });
  });

  it('title: required, 120 characters accepted, 121 refused', () => {
    expect(erreurs(brouillon({ titre: '   ' }))).toEqual([{ champ: 'titre', code: 'obligatoire' }]);
    expect(erreurs(brouillon({ titre: x(120) }))).toEqual([]);
    expect(erreurs(brouillon({ titre: x(121) }))).toEqual([{ champ: 'titre', code: 'trop_long' }]);
    expect(erreurs(brouillon({ titre: ` ${x(120)} ` }))).toEqual([]);
  });

  it('portions: whole number from 1 to 100', () => {
    expect(erreurs(brouillon({ portions: '1' }))).toEqual([]);
    expect(erreurs(brouillon({ portions: '100' }))).toEqual([]);
    expect(erreurs(brouillon({ portions: '0' }))).toEqual([{ champ: 'portions', code: 'hors_limites' }]);
    expect(erreurs(brouillon({ portions: '101' }))).toEqual([{ champ: 'portions', code: 'hors_limites' }]);
    expect(erreurs(brouillon({ portions: '2,5' }))).toEqual([{ champ: 'portions', code: 'format' }]);
    expect(erreurs(brouillon({ portions: '' }))).toEqual([{ champ: 'portions', code: 'obligatoire' }]);
  });

  it('ingredient: name required and ≤ 120, unit ≤ 20 (empty → null)', () => {
    const ligne = (nom: string, unite = '') => brouillon({ ingredients: [{ quantite: '', unite, nom }] });
    expect(erreurs(ligne(x(120), x(20)))).toEqual([]);
    expect(erreurs(ligne(x(121)))).toEqual([{ champ: 'ingredients[0].nom', code: 'trop_long' }]);
    expect(erreurs(ligne('sel', x(21)))).toEqual([{ champ: 'ingredients[0].unite', code: 'trop_long' }]);
    expect(erreurs(brouillon({ ingredients: [{ quantite: '2', unite: '', nom: ' ' }] }))).toEqual([
      { champ: 'ingredients[0].nom', code: 'obligatoire' },
    ]);
    const r = validerSaisie(ligne('sel'));
    expect(r.valide && r.saisie.ingredients[0]).toEqual({ quantite: null, unite: null, nom: 'sel' });
  });

  it('step: ≤ 2000 characters', () => {
    expect(erreurs(brouillon({ etapes: [x(2000)] }))).toEqual([]);
    expect(erreurs(brouillon({ etapes: [x(2001)] }))).toEqual([{ champ: 'etapes[0].texte', code: 'trop_long' }]);
  });

  it('ignores rows left entirely empty, and needs one ingredient and one step', () => {
    const vide = { quantite: ' ', unite: '', nom: '' };
    expect(erreurs(brouillon({ ingredients: [vide], etapes: ['  '] }))).toEqual([
      { champ: 'ingredients', code: 'liste_vide' },
      { champ: 'etapes', code: 'liste_vide' },
    ]);
    const r = validerSaisie(brouillon({ ingredients: [vide, { quantite: '', unite: '', nom: 'sel' }], etapes: ['', 'Saler.'] }));
    expect(r.valide && r.correspondance).toEqual({ ingredients: [1], etapes: [1] });
  });

  it('names the displayed row when an empty row comes before the faulty one', () => {
    const r = erreurs(
      brouillon({ ingredients: [{ quantite: '', unite: '', nom: '' }, { quantite: '1', unite: '', nom: '' }], etapes: ['', x(2001)] }),
    );
    expect(r).toEqual([
      { champ: 'ingredients[1].nom', code: 'obligatoire' },
      { champ: 'etapes[1].texte', code: 'trop_long' },
    ]);
  });

  it('lists errors in display order', () => {
    const r = erreurs({ titre: '', portions: 'x', ingredients: [{ quantite: 'abc', unite: x(21), nom: '' }], etapes: [x(2001)] });
    expect(r.map((e) => e.champ)).toEqual([
      'titre',
      'portions',
      'ingredients[0].quantite',
      'ingredients[0].unite',
      'ingredients[0].nom',
      'etapes[0].texte',
    ]);
  });

  it('refuses more than 100 ingredients or steps', () => {
    const cent = Array.from({ length: 100 }, () => ({ quantite: '', unite: '', nom: 'sel' }));
    expect(erreurs(brouillon({ ingredients: cent, etapes: Array(100).fill('a') }))).toEqual([]);
    expect(erreurs(brouillon({ ingredients: [...cent, cent[0]], etapes: Array(101).fill('a') }))).toEqual([
      { champ: 'ingredients', code: 'liste_trop_longue' },
      { champ: 'etapes', code: 'liste_trop_longue' },
    ]);
  });
});

describe('lireQuantite', () => {
  it.each([
    ['0,5', 0.5],
    ['0.5', 0.5],
    [',5', 0.5],
    ['200', 200],
    ['0,001', 0.001],
    ['1000000', 1_000_000],
    ['0.5000', 0.5],
    ['', null],
  ])('reads %s', (texte, valeur) => expect(lireQuantite(texte)).toEqual({ valeur }));

  it.each([
    ['0', 'hors_limites'],
    ['1000000,001', 'hors_limites'],
    ['0,0001', 'trop_de_decimales'],
    ['abc', 'format'],
    ['1,2,3', 'format'],
    ['-1', 'format'],
    ['1e3', 'format'],
  ])('refuses %s', (texte, code) => expect(lireQuantite(texte)).toEqual({ code }));
});

describe('versLignesAffichees', () => {
  it('maps the indexes sent back to the rows displayed', () => {
    expect(
      versLignesAffichees(
        [
          { champ: 'ingredients[0].nom', code: 'trop_long' },
          { champ: 'etapes[1].texte', code: 'obligatoire' },
          { champ: 'titre', code: 'obligatoire' },
          { champ: 'ingredients', code: 'liste_vide' },
        ],
        { ingredients: [2], etapes: [0, 3] },
      ),
    ).toEqual([
      { champ: 'ingredients[2].nom', code: 'trop_long' },
      { champ: 'etapes[3].texte', code: 'obligatoire' },
      { champ: 'titre', code: 'obligatoire' },
      { champ: 'ingredients', code: 'liste_vide' },
    ]);
  });
});

describe('formatting', () => {
  it('writes "200 g farine", leaves out what is absent, French decimals', () => {
    expect(formaterIngredient({ quantite: 200, unite: 'g', nom: 'farine' })).toBe('200 g farine');
    expect(formaterIngredient({ quantite: null, unite: null, nom: 'sel' })).toBe('sel');
    expect(formaterIngredient({ quantite: 0.5, unite: null, nom: 'citron' })).toBe('0,5 citron');
  });

  it('turns a recipe into a draft with a decimal comma', () => {
    const b = versBrouillon({
      id: 1, titre: 'T', portions: 2, version: 0, creeeLe: '', modifieeLe: '',
      ingredients: [{ quantite: 0.5, unite: null, nom: 'lait' }], etapes: [{ texte: 'a' }],
    });
    expect(b).toEqual({ titre: 'T', portions: '2', ingredients: [{ quantite: '0,5', unite: '', nom: 'lait' }], etapes: ['a'] });
  });
});

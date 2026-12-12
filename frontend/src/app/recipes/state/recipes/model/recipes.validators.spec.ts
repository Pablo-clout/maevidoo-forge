import {
  DraftRecipe,
  readQuantity,
  validateInput,
  toDraft,
  toDisplayedLines,
  readTags,
  cleanTag,
  isText,
} from './recipes.validators';

const draft = (partial: Partial<DraftRecipe> = {}): DraftRecipe => ({
  title: 'Crêpes',
  servings: '4',
  category: 'dessert',
  tags: [],
  ingredients: [{ quantity: '200', unit: 'g', name: 'farine' }],
  steps: ['Mélanger.'],
  ...partial,
});
const errors = (b: DraftRecipe) => {
  const r = validateInput(b);
  return r.valid ? [] : r.errors;
};
const x = (n: number) => 'x'.repeat(n);

describe('isText (recipes/T05 AC-7): the characters the API accepts in a name or a unit', () => {
  it('refuses a control character but the spaces, and a lone surrogate half', () => {
    expect(isText('sel fin\tde Guérande 😀\n')).toBe(true);
    expect(isText('c.\u00a0à\u00a0s.\r\n')).toBe(true);
    for (const bad of ['sel\u0007', '\u0000', '\u001b', 'sel\u000b', 'sel\u000c', 's\u001c', 's\u001d', 's\u001e', 's\u001f', 'x\u007f', '\u0085', 'a\ud83d', '\ude00a']) expect(isText(bad)).toBe(false);
  });
});

describe('validateInput', () => {
  it('accepts a full recipe and trims every text', () => {
    const r = validateInput(
      draft({ title: '  Crêpes ', ingredients: [{ quantity: ' 0,5 ', unit: ' l ', name: ' lait ' }], steps: ['  Cuire.\nServir.  '] }),
    );
    expect(r).toEqual({
      valid: true,
      input: {
        title: 'Crêpes', servings: 4, category: 'dessert', ingredients: [{ quantity: 0.5, unit: 'l', name: 'lait' }],
        steps: [{ text: 'Cuire.\nServir.' }], tags: [],
      },
      match: { ingredients: [0], steps: [0] },
    });
  });

  // AC-1
  it('tags: trimmed, spaces reduced, lower case, empty dropped, duplicates merged', () => {
    const r = validateInput(draft({ tags: [' Été ', 'rapide', '', 'fait   maison', 'ÉTÉ'] }));
    expect(r.valid && r.input.tags).toEqual(['été', 'rapide', 'fait maison']);
    expect(readTags([])).toEqual({ value: [] });
    expect(cleanTag('  Fait   MAISON ')).toBe('fait maison');
  });

  // AC-2
  it('tags: 10 accepted, 11 refused; 30 characters accepted, 31 refused', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);
    expect(errors(draft({ tags: many(10) }))).toEqual([]);
    expect(errors(draft({ tags: many(11) }))).toEqual([{ field: 'tags', code: 'list_too_long' }]);
    expect(errors(draft({ tags: [x(30)] }))).toEqual([]);
    expect(errors(draft({ tags: ['ok', x(31)] }))).toEqual([{ field: 'tags', code: 'too_long' }]);
  });

  it('a server error on one tag keeps its index (the form shows it under the tags field)', () => {
    expect(toDisplayedLines([{ field: 'tags[3]', code: 'too_long' }], { ingredients: [], steps: [] })).toEqual([
      { field: 'tags[3]', code: 'too_long' },
    ]);
  });

  it('title: required, 120 characters accepted, 121 refused', () => {
    expect(errors(draft({ title: '   ' }))).toEqual([{ field: 'title', code: 'required' }]);
    expect(errors(draft({ title: x(120) }))).toEqual([]);
    expect(errors(draft({ title: x(121) }))).toEqual([{ field: 'title', code: 'too_long' }]);
    expect(errors(draft({ title: ` ${x(120)} ` }))).toEqual([]);
  });

  it('servings: whole number from 1 to 100', () => {
    expect(errors(draft({ servings: '1' }))).toEqual([]);
    expect(errors(draft({ servings: '100' }))).toEqual([]);
    expect(errors(draft({ servings: '0' }))).toEqual([{ field: 'servings', code: 'out_of_range' }]);
    expect(errors(draft({ servings: '101' }))).toEqual([{ field: 'servings', code: 'out_of_range' }]);
    expect(errors(draft({ servings: '2,5' }))).toEqual([{ field: 'servings', code: 'format' }]);
    expect(errors(draft({ servings: '' }))).toEqual([{ field: 'servings', code: 'required' }]);
  });

  it('ingredient: name required and ≤ 120, unit ≤ 20 (empty → null)', () => {
    const line = (name: string, unit = '') => draft({ ingredients: [{ quantity: '', unit, name }] });
    expect(errors(line(x(120), x(20)))).toEqual([]);
    expect(errors(line(x(121)))).toEqual([{ field: 'ingredients[0].name', code: 'too_long' }]);
    expect(errors(line('sel', x(21)))).toEqual([{ field: 'ingredients[0].unit', code: 'too_long' }]);
    expect(errors(draft({ ingredients: [{ quantity: '2', unit: '', name: ' ' }] }))).toEqual([
      { field: 'ingredients[0].name', code: 'required' },
    ]);
    const r = validateInput(line('sel'));
    expect(r.valid && r.input.ingredients[0]).toEqual({ quantity: null, unit: null, name: 'sel' });
  });

  it('step: ≤ 2000 characters', () => {
    expect(errors(draft({ steps: [x(2000)] }))).toEqual([]);
    expect(errors(draft({ steps: [x(2001)] }))).toEqual([{ field: 'steps[0].text', code: 'too_long' }]);
  });

  it('ignores rows left entirely empty, and needs one ingredient and one step', () => {
    const empty = { quantity: ' ', unit: '', name: '' };
    expect(errors(draft({ ingredients: [empty], steps: ['  '] }))).toEqual([
      { field: 'ingredients', code: 'list_empty' },
      { field: 'steps', code: 'list_empty' },
    ]);
    const r = validateInput(draft({ ingredients: [empty, { quantity: '', unit: '', name: 'sel' }], steps: ['', 'Saler.'] }));
    expect(r.valid && r.match).toEqual({ ingredients: [1], steps: [1] });
  });

  it('names the displayed row when an empty row comes before the faulty one', () => {
    const r = errors(
      draft({ ingredients: [{ quantity: '', unit: '', name: '' }, { quantity: '1', unit: '', name: '' }], steps: ['', x(2001)] }),
    );
    expect(r).toEqual([
      { field: 'ingredients[1].name', code: 'required' },
      { field: 'steps[1].text', code: 'too_long' },
    ]);
  });

  it('lists errors in display order', () => {
    const r = errors({ title: '', servings: 'x', category: 'main', tags: [], ingredients: [{ quantity: 'abc', unit: x(21), name: '' }], steps: [x(2001)] });
    expect(r.map((e) => e.field)).toEqual([
      'title',
      'servings',
      'ingredients[0].quantity',
      'ingredients[0].unit',
      'ingredients[0].name',
      'steps[0].text',
    ]);
  });

  it('refuses more than 100 ingredients or steps', () => {
    const hundred = Array.from({ length: 100 }, () => ({ quantity: '', unit: '', name: 'sel' }));
    expect(errors(draft({ ingredients: hundred, steps: Array(100).fill('a') }))).toEqual([]);
    expect(errors(draft({ ingredients: [...hundred, hundred[0]], steps: Array(101).fill('a') }))).toEqual([
      { field: 'ingredients', code: 'list_too_long' },
      { field: 'steps', code: 'list_too_long' },
    ]);
  });
});

describe('readQuantity', () => {
  it.each([
    ['0,5', 0.5],
    ['0.5', 0.5],
    [',5', 0.5],
    ['200', 200],
    ['0,001', 0.001],
    ['1000000', 1_000_000],
    ['0.5000', 0.5],
    ['', null],
  ])('reads %s', (text, value) => expect(readQuantity(text)).toEqual({ value }));

  it.each([
    ['0', 'out_of_range'],
    ['1000000,001', 'out_of_range'],
    ['0,0001', 'too_many_decimals'],
    ['abc', 'format'],
    ['1,2,3', 'format'],
    ['-1', 'format'],
    ['1e3', 'format'],
  ])('refuses %s', (text, code) => expect(readQuantity(text)).toEqual({ code }));
});

describe('toDisplayedLines', () => {
  it('maps the indexes sent back to the rows displayed', () => {
    expect(
      toDisplayedLines(
        [
          { field: 'ingredients[0].name', code: 'too_long' },
          { field: 'steps[1].text', code: 'required' },
          { field: 'title', code: 'required' },
          { field: 'ingredients', code: 'list_empty' },
        ],
        { ingredients: [2], steps: [0, 3] },
      ),
    ).toEqual([
      { field: 'ingredients[2].name', code: 'too_long' },
      { field: 'steps[3].text', code: 'required' },
      { field: 'title', code: 'required' },
      { field: 'ingredients', code: 'list_empty' },
    ]);
  });
});

describe('draft of a recipe', () => {
  it('turns a recipe into a draft with a decimal comma', () => {
    const b = toDraft({
      id: 1, title: 'T', servings: 2, category: 'drink', version: 0, createdAt: '', editedAt: '', photos: [],
      ingredients: [{ quantity: 0.5, unit: null, name: 'lait' }], steps: [{ text: 'a' }], tags: ['été', 'rapide'],
    });
    expect(b).toEqual({
      title: 'T', servings: '2', category: 'drink', ingredients: [{ quantity: '0,5', unit: '', name: 'lait' }], steps: ['a'],
      tags: ['été', 'rapide'],
    });
  });
});

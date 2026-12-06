import { IngredientComposition, Nutrients } from './composition.model';
import { NUTRIENT_ROWS, hasSearchWord, isCounted, isGramUnit, isUnknown, prefillText, searchText } from './composition.validators';

/** The API's units, read from the repository (the specs run in Node, from frontend/). */
const UNITS_CSV = '../backend/src/main/resources/nutrition/units.csv';
/** Node's file reading, imported at run time: the specs are typed for the browser, not for Node. */
async function readText(path: string): Promise<string> {
  const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { readFileSync(path: string, encoding: 'utf8'): string };
  return fs.readFileSync(path, 'utf8');
}

const amount = (value: number, complete = true, known = true) => ({ value, complete, known });
const nutrients = (over: Partial<Nutrients> = {}): Nutrients => ({
  energyKcal: amount(100),
  protein: amount(1),
  carbohydrates: amount(2),
  sugars: amount(3),
  fat: amount(4),
  saturatedFat: amount(5),
  fibre: amount(6),
  salt: amount(7),
  ...over,
});
const line = (over: Partial<IngredientComposition> = {}): IngredientComposition => ({
  name: 'farine',
  food: { code: '9410', name: 'Farine de blé' },
  matchedBy: 'automatic',
  grams: 250,
  weight: 'exact',
  ...over,
});

describe('nutrition screen rules', () => {
  // AC-2
  it('lists the eight values of the label, "of which" rows under their parent', () => {
    expect(NUTRIENT_ROWS.map((r) => r.key)).toEqual([
      'energyKcal',
      'carbohydrates',
      'sugars',
      'protein',
      'fat',
      'saturatedFat',
      'fibre',
      'salt',
    ]);
    expect(NUTRIENT_ROWS.filter((r) => r.part).map((r) => r.key)).toEqual(['sugars', 'saturatedFat']);
    expect(NUTRIENT_ROWS.filter((r) => r.unit === 'kcal').map((r) => r.key)).toEqual(['energyKcal']);
  });

  // AC-3
  it('an ingredient counts with a food and a weight, exact or estimated', () => {
    expect(isCounted(line())).toBe(true);
    expect(isCounted(line({ weight: 'estimated', grams: 100 }))).toBe(true);
    expect(isCounted(line({ weight: 'unknown', grams: null }))).toBe(false);
    expect(isCounted(line({ food: null, matchedBy: 'none', grams: null }))).toBe(false);
  });

  // nutrition/T04 AC-3 (mend N2): unknown is the API's `known: false`, never guessed from the value
  it('a value is unknown when no counted food has a value for it', () => {
    expect(isUnknown(nutrients().fibre)).toBe(false);
    expect(isUnknown(amount(0, false, false))).toBe(true);
    expect(isUnknown(amount(0, true, false))).toBe(true); // nothing counted at all
    expect(isUnknown(amount(1.2, false))).toBe(false);
    expect(isUnknown(amount(0, false))).toBe(false); // a rounded 0.0 beside a food with no value: a value with "*"
    expect(isUnknown(amount(0, true))).toBe(false); // a known zero (salt of sugar) is written 0
  });

  // nutrition/T04 AC-7 (C-33): the gram units of units.csv, read as the API reads them
  it('a unit says grams as units.csv does: g, gr, gramme, any case, dots or plural', () => {
    for (const unit of ['g', 'G', 'gr', 'gr.', 'grs', 'GRS.', 'gramme', 'grammes', 'Grammes', ' g ']) {
      expect(isGramUnit(unit), unit).toBe(true);
    }
    for (const unit of [null, '', 'kg', 'mg', 'gousse', 'gs', 'ml']) {
      expect(isGramUnit(unit), String(unit)).toBe(false);
    }
  });

  // nutrition/T04 mend N3: a text the API's search reads as empty has no search word
  it('a search word is a letter or a digit outside the brackets', () => {
    for (const text of ['farine', 'farine (T45)', '45', 'sel !']) expect(hasSearchWord(text), text).toBe(true);
    for (const text of ['', '(T45)', '()', '-', '🍓', '( facultatif ) (sel)', '\u0301', '(farine']) expect(hasSearchWord(text), text).toBe(false);
  });

  // nutrition/T04 mend N8: the gram units are those of the API's units.csv (exact, 1 g), read as the API reads them
  it('the gram units are exactly the exact 1 g lines of units.csv', async () => {
    const rows = (await readText(UNITS_CSV))
      .split('\n')
      .filter((line) => line.trim() !== '' && !line.startsWith('#'))
      .slice(1) // the header
      .map((line) => line.split(','));
    expect(rows.length).toBeGreaterThan(10);
    for (const [unit, grams, weight] of rows) {
      expect(isGramUnit(unit), unit).toBe(Number(grams) === 1 && weight.trim() === 'exact');
    }
  });

  // AC-4
  it('a search text is trimmed, its spaces reduced, cut to 100 characters', () => {
    expect(searchText('  farine   de  blé ')).toBe('farine de blé');
    expect(searchText('   ')).toBe('');
    expect(searchText('a'.repeat(120))).toBe('a'.repeat(100));
    expect(searchText(`${'a'.repeat(99)} b`)).toBe('a'.repeat(99));
  });

  // nutrition/T04 AC-2 (C-31): never half an emoji (the API refuses a lone surrogate, the address cannot hold it)
  it('a search text is cut without cutting an emoji', () => {
    expect(searchText(`${'a'.repeat(99)}🧂`)).toBe('a'.repeat(99));
    expect(searchText(`${'a'.repeat(98)}🧂`)).toBe(`${'a'.repeat(98)}🧂`);
    // the cook emoji is 5 units (woman, joiner, pan): whole or not at all
    expect(searchText(`${'a'.repeat(96)}👩‍🍳`)).toBe('a'.repeat(96));
    expect(searchText(`${'a'.repeat(95)}👩‍🍳`)).toBe(`${'a'.repeat(95)}👩‍🍳`);
    expect(/[\ud800-\udbff](?![\udc00-\udfff])/.test(searchText('🧂'.repeat(60)))).toBe(false);
  });

  // nutrition/T04 AC-2 (C-31): the picker never starts with a search the API refuses
  it('the search a picker starts with: the name, or nothing when it has no word outside its brackets', () => {
    expect(prefillText('farine (T45)')).toBe('farine (T45)');
    expect(prefillText('  sel   (facultatif) ')).toBe('sel (facultatif)');
    expect(prefillText('(facultatif)')).toBe('');
    expect(prefillText('()')).toBe('');
    expect(prefillText('(sel) (poivre)')).toBe('');
    expect(prefillText('(farine')).toBe('');
    expect(prefillText('\u0301')).toBe('');
    expect(prefillText('🧂 !')).toBe('');
    expect(prefillText(`${'a'.repeat(99)}🧂`)).toBe('a'.repeat(99));
  });
});

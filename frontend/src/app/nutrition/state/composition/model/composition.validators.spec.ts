import { IngredientComposition, Nutrients } from './composition.model';
import { NUTRIENT_ROWS, isCounted, isGramUnit, isUnknown, prefillText, searchText } from './composition.validators';

const amount = (value: number, complete = true) => ({ value, complete });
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

  // nutrition/T04 AC-3: incomplete with nothing counted = unknown; incomplete with a value = a value with "*"
  it('a value is unknown when incomplete and nothing is counted for it', () => {
    expect(isUnknown(nutrients().fibre)).toBe(false);
    expect(isUnknown(amount(0, false))).toBe(true);
    expect(isUnknown(amount(1.2, false))).toBe(false);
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

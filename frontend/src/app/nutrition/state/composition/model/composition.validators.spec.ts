import { IngredientComposition, Nutrients } from './composition.model';
import { NUTRIENT_ROWS, hasIncomplete, isCounted, searchText } from './composition.validators';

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

  // AC-3
  it('says when one of the values is incomplete', () => {
    expect(hasIncomplete(nutrients())).toBe(false);
    expect(hasIncomplete(nutrients({ fibre: amount(0, false) }))).toBe(true);
  });

  // AC-4
  it('a search text is trimmed, its spaces reduced, cut to 100 characters', () => {
    expect(searchText('  farine   de  blé ')).toBe('farine de blé');
    expect(searchText('   ')).toBe('');
    expect(searchText('a'.repeat(120))).toBe('a'.repeat(100));
    expect(searchText(`${'a'.repeat(99)} b`)).toBe('a'.repeat(99));
  });
});

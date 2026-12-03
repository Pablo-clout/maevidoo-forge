import { scaleIngredients, scaleQuantity, screenFrom, servingsFrom } from './cooking.validators';

describe('kitchen mode rules', () => {
  // AC-6
  it('reads the screen of the address: 0 = ingredients, the nearest valid one otherwise', () => {
    expect(screenFrom('0', 3)).toBe(0);
    expect(screenFrom('2', 3)).toBe(2);
    expect(screenFrom('3', 3)).toBe(3);
    expect(screenFrom('99', 3)).toBe(3);
    expect(screenFrom('-1', 3)).toBe(0);
    expect(screenFrom('2.5', 3)).toBe(0);
    expect(screenFrom('abc', 3)).toBe(0);
    expect(screenFrom('', 3)).toBe(0);
    expect(screenFrom(null, 3)).toBe(0);
    expect(screenFrom(undefined, 3)).toBe(0);
    expect(screenFrom('5', 0)).toBe(0);
  });

  // AC-11
  it('reads the servings of the address: 1 to 100, else the recipe’s own', () => {
    expect(servingsFrom('6', 4)).toBe(6);
    expect(servingsFrom('1', 4)).toBe(1);
    expect(servingsFrom('100', 4)).toBe(100);
    expect(servingsFrom('0', 4)).toBe(4);
    expect(servingsFrom('101', 4)).toBe(4);
    expect(servingsFrom('-2', 4)).toBe(4);
    expect(servingsFrom('2.5', 4)).toBe(4);
    expect(servingsFrom('six', 4)).toBe(4);
    expect(servingsFrom(null, 4)).toBe(4);
  });

  // AC-11
  it('scales a quantity in proportion, 3 decimals at most', () => {
    expect(scaleQuantity(200, 4, 6)).toBe(300);
    expect(scaleQuantity(200, 4, 4)).toBe(200);
    expect(scaleQuantity(0.5, 4, 2)).toBe(0.25);
    expect(scaleQuantity(1, 3, 1)).toBe(0.333);
    expect(scaleQuantity(2, 3, 1)).toBe(0.667);
    expect(scaleQuantity(0.1, 1, 3)).toBe(0.3); // not 0.30000000000000004
    expect(scaleQuantity(1_000_000, 1, 100)).toBe(100_000_000);
    expect(scaleQuantity(0.001, 100, 1)).toBe(0.001); // never rounded down to 0
  });

  // AC-11
  it('scales every ingredient that has a quantity, leaves the others as they are', () => {
    const ingredients = [
      { quantity: 200, unit: 'g', name: 'farine' },
      { quantity: null, unit: null, name: 'sel' },
      { quantity: null, unit: 'pincée', name: 'poivre' },
    ];
    expect(scaleIngredients(ingredients, 4, 2)).toEqual([
      { quantity: 100, unit: 'g', name: 'farine' },
      { quantity: null, unit: null, name: 'sel' },
      { quantity: null, unit: 'pincée', name: 'poivre' },
    ]);
    expect(ingredients[0].quantity).toBe(200); // the recipe read is not changed
  });
});

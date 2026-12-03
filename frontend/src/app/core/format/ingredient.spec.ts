import { formatIngredient, formatQuantity } from './ingredient';

describe('ingredient formatting', () => {
  it('writes "200 g farine", leaves out what is absent, French decimals', () => {
    expect(formatIngredient({ quantity: 200, unit: 'g', name: 'farine' })).toBe('200 g farine');
    expect(formatIngredient({ quantity: null, unit: null, name: 'sel' })).toBe('sel');
    expect(formatIngredient({ quantity: 0.5, unit: null, name: 'citron' })).toBe('0,5 citron');
    expect(formatIngredient({ quantity: null, unit: 'pincée', name: 'sel' })).toBe('pincée sel');
  });

  it('groups thousands and keeps 3 decimals at most', () => {
    expect(formatQuantity(1_000_000).replace(/\s/g, ' ')).toBe('1 000 000');
    expect(formatQuantity(0.3333333)).toBe('0,333');
    expect(formatQuantity(0.001)).toBe('0,001');
  });
});

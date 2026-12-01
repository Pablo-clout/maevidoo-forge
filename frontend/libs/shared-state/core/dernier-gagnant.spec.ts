import { DernierGagnant } from './dernier-gagnant';

describe('DernierGagnant', () => {
  it('aborts the previous signal when a new request starts', () => {
    const d = new DernierGagnant();
    const premier = d.suivant();
    const second = d.suivant();
    expect(premier.aborted).toBe(true);
    expect(second.aborted).toBe(false);
    d.annuler();
    expect(second.aborted).toBe(true);
  });
});

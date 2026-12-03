import { LastWins } from './last-wins';

describe('LastWins', () => {
  it('aborts the previous signal when a new request starts', () => {
    const d = new LastWins();
    const first = d.next();
    const second = d.next();
    expect(first.aborted).toBe(true);
    expect(second.aborted).toBe(false);
    d.cancel();
    expect(second.aborted).toBe(true);
  });
});

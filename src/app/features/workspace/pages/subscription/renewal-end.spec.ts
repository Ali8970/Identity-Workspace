import { renewalEndsAt } from './renewal-end';

const NOW = Date.parse('2026-11-22T10:00:00.000Z');

describe('renewalEndsAt', () => {
  it('adds the renewal months to the current end, so no day is lost', () => {
    expect(renewalEndsAt('2026-12-10T00:00:00.000Z', 12, NOW)).toBe('2027-12-10T00:00:00.000Z');
  });

  it('starts from now when the term has already ended', () => {
    expect(renewalEndsAt('2026-10-01T00:00:00.000Z', 1, NOW)).toBe('2026-12-22T10:00:00.000Z');
  });

  it('keeps the day unless the target month is shorter, like the server', () => {
    expect(renewalEndsAt('2027-01-31T00:00:00.000Z', 1, NOW)).toBe('2027-02-28T00:00:00.000Z');
  });
});

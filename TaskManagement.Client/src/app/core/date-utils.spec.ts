import { describe, expect, it } from 'vitest';
import { addDays, diffDays, parseIsoDate, parseServerUtc, timeAgo, toIsoDate } from './date-utils';

describe('date-utils', () => {
  it('round-trips ISO dates without time-zone drift', () => {
    expect(toIsoDate(parseIsoDate('2026-03-29'))).toBe('2026-03-29');
    expect(toIsoDate(parseIsoDate('2026-10-25'))).toBe('2026-10-25');
  });

  it('counts calendar days across month and year boundaries', () => {
    expect(diffDays('2026-12-30', '2027-01-02')).toBe(3);
    expect(diffDays('2026-12-19', '2026-12-18')).toBe(-1);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('treats server timestamps without an offset as UTC', () => {
    expect(parseServerUtc('2026-12-19T10:00:00').toISOString()).toBe('2026-12-19T10:00:00.000Z');
    expect(parseServerUtc('2026-12-19T10:00:00Z').toISOString()).toBe('2026-12-19T10:00:00.000Z');
    expect(parseServerUtc('2026-12-19T12:00:00+02:00').toISOString()).toBe('2026-12-19T10:00:00.000Z');
  });

  it('describes recent times in relative terms', () => {
    const now = new Date('2026-12-19T12:00:00Z');
    expect(timeAgo(new Date('2026-12-19T11:59:50Z'), now)).toBe('just now');
    expect(timeAgo(new Date('2026-12-19T11:55:00Z'), now)).toMatch(/5 minutes ago/);
  });
});

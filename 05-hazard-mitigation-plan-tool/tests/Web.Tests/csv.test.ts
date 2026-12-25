import { describe, expect, it } from 'vitest';
import { sanitizeCsvCell } from '../../src/Web/src/utils/csv';
import { formatDate, formatUtcStamp, operatorError } from '../../src/Web/src/utils/formatters';

describe('GovCon CSV sanitization and stamps', () => {
  it('prefixes formula-injection characters including tab and CR', () => {
    expect(sanitizeCsvCell('=1+1')).toBe("'=1+1");
    expect(sanitizeCsvCell('+cmd')).toBe("'+cmd");
    expect(sanitizeCsvCell('-2')).toBe("'-2");
    expect(sanitizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(sanitizeCsvCell('\t=1+1')).toBe('"\'\t=1+1"');
    expect(sanitizeCsvCell('\r=1+1')).toBe('"\'\r=1+1"');
    expect(sanitizeCsvCell('Wake')).toBe('Wake');
  });

  it('quotes commas and doubled quotes', () => {
    expect(sanitizeCsvCell('Wake, NC')).toBe('"Wake, NC"');
    expect(sanitizeCsvCell('Say "hello"')).toBe('"Say ""hello"""');
  });

  it('appends an explicit UTC zone to displayed dates', () => {
    expect(formatDate('2018-09-14T00:00:00Z')).toMatch(/UTC$/);
    expect(formatUtcStamp('2026-12-25T16:05:00.000Z')).toBe('2026-12-25 16:05 UTC');
  });

  it('builds a human-readable operator error with a reference ID', () => {
    const fail = operatorError('CSV', 'Export failed');
    expect(fail.id).toMatch(/^REF-CSV-[0-9A-F]{4}$/);
    expect(fail.text).toContain('Export failed');
    expect(fail.text).toContain(fail.id);
    expect(fail.text).not.toMatch(/at Object\./);
  });
});

import { describe, expect, it } from 'vitest';
import {
  advance,
  classifyChange,
  payablePaise,
  quoteChange,
  unusedValuePaise,
} from '../src/modules/plan-change/proration';

const utc = (value: string) => new Date(`${value}T00:00:00.000Z`);

/** A monthly upgrade halfway through a 30-day period, so the charge is half the difference. */
const halfway = (difference: number) =>
  quoteChange({
    fromPaise: 1000,
    fromMonths: 1,
    toPaise: 1000 + difference,
    toMonths: 1,
    periodStart: utc('2027-04-01'),
    periodEnd: utc('2027-05-01'),
    now: utc('2027-04-16'),
  });

describe('proration', () => {
  it('charges nothing, at least ₹1, or the exact paise', () => {
    expect([0, 50, 100, 150].map(payablePaise)).toEqual([0, 100, 100, 150]);
    expect(halfway(100).chargePaise).toBe(100); // half is ₹0.50
    expect(halfway(200).chargePaise).toBe(100); // half is ₹1
    expect(halfway(300).chargePaise).toBe(150); // half is ₹1.50
    expect(halfway(0)).toMatchObject({ changeType: 'SWITCH', timing: 'NOW', chargePaise: 0 });
  });

  it('uses the real length of each month, including a leap February', () => {
    const day = (start: string, end: string) =>
      unusedValuePaise(87_000, utc(start), utc(end), 1, new Date(utc(end).getTime() - 86_400_000));
    expect(day('2028-02-01', '2028-03-01')).toBe(3000); // 29 days
    expect(day('2027-02-01', '2027-03-01')).toBe(3107); // 28 days
    expect(day('2027-04-01', '2027-05-01')).toBe(2900); // 30 days
    expect(day('2027-05-01', '2027-06-01')).toBe(2806); // 31 days
  });

  it('counts every prepaid period and clamps month ends', () => {
    const start = utc('2027-01-31');
    const end = advance(advance(start, 1), 1);
    expect(advance(start, 1).toISOString()).toBe(utc('2027-02-28').toISOString());
    expect(unusedValuePaise(100_000, start, end, 1, start)).toBe(200_000);
    expect(unusedValuePaise(100_000, start, end, 1, end)).toBe(0);
  });

  it('compares price per month, and defers what it cannot charge', () => {
    expect(classifyChange(1000, 1, 12_000, 12)).toBe('SWITCH');
    expect(classifyChange(1000, 1, 10_000, 12)).toBe('DOWNGRADE');
    expect(classifyChange(10_000, 12, 1000, 1)).toBe('UPGRADE');

    const base = {
      periodStart: utc('2027-01-01'),
      periodEnd: utc('2028-01-01'),
      now: utc('2027-01-01'),
      fromPaise: 120_000,
      fromMonths: 12,
    };
    // A dearer monthly price, but a whole unused year of credit.
    expect(quoteChange({ ...base, toPaise: 20_000, toMonths: 1 })).toMatchObject({
      changeType: 'UPGRADE',
      timing: 'RENEWAL',
      chargePaise: 0,
    });
    expect(
      quoteChange({ ...base, toPaise: 120_000, toMonths: 6, now: utc('2027-12-31') }),
    ).toMatchObject({ changeType: 'UPGRADE', timing: 'NOW' });
  });
});

/**
 * Money and period rules for plan changes. Pure functions: integer paise, UTC
 * instants, and one half-up rounding per result.
 */
import { addBillingCycle } from '../subscription/subscription.utils';

/** Length of one billing period in months. */
export type PeriodMonths = number;

export type ChangeType = 'UPGRADE' | 'DOWNGRADE' | 'SWITCH';
export type ChangeTiming = 'NOW' | 'RENEWAL';

export const MIN_CHARGE_PAISE = 100;
export const QUOTE_MINUTES = 30;

export function advance(from: Date, months: PeriodMonths): Date {
  const years = months % 12 === 0;
  let date = from;
  for (let i = 0; i < (years ? months / 12 : months); i += 1) {
    date = addBillingCycle(date, years ? 'YEARLY' : 'MONTHLY');
  }
  return date;
}

/**
 * The part of `pricePaise` (the price of one period) not yet used. Periods are
 * walked forward from `start`, so month lengths, leap years and several prepaid
 * periods are all counted as they were sold.
 */
export function unusedValuePaise(
  pricePaise: number,
  start: Date,
  end: Date,
  months: PeriodMonths,
  now: Date,
): number {
  if (months < 1) throw new Error('A billing period must be at least one month.');
  let numerator = 0n;
  let denominator = 1n;
  let from = start;
  while (from < end) {
    const to = advance(from, months);
    const length = BigInt(to.getTime() - from.getTime());
    const left = Math.min(to.getTime(), end.getTime()) - Math.max(from.getTime(), now.getTime());
    if (left > 0) {
      numerator = numerator * length + BigInt(pricePaise) * BigInt(left) * denominator;
      denominator *= length;
    }
    from = to;
  }
  // Half-up; values here are never negative.
  return Number((numerator * 2n + denominator) / (denominator * 2n));
}

/** Compares price per month exactly, without dividing. */
export function classifyChange(
  fromPaise: number,
  fromMonths: PeriodMonths,
  toPaiseValue: number,
  toMonths: PeriodMonths,
): ChangeType {
  const current = BigInt(fromPaise) * BigInt(toMonths);
  const next = BigInt(toPaiseValue) * BigInt(fromMonths);
  if (next > current) return 'UPGRADE';
  return next < current ? 'DOWNGRADE' : 'SWITCH';
}

/** Razorpay cannot take less than ₹1; nothing owed stays nothing. */
export const payablePaise = (paise: number): number =>
  paise <= 0 ? 0 : Math.max(paise, MIN_CHARGE_PAISE);

export interface ChangeQuoteInput {
  fromPaise: number;
  fromMonths: PeriodMonths;
  toPaise: number;
  toMonths: PeriodMonths;
  periodStart: Date;
  periodEnd: Date;
  now: Date;
}

export interface ChangeQuote {
  changeType: ChangeType;
  timing: ChangeTiming;
  creditPaise: number;
  chargePaise: number;
  effectiveDate: Date;
  /** When the running period ends once the change is in force. */
  newPeriodEnd: Date;
}

export function quoteChange(input: ChangeQuoteInput): ChangeQuote {
  const { fromPaise, fromMonths, toPaise: toPrice, toMonths, periodStart, periodEnd, now } = input;
  const changeType = classifyChange(fromPaise, fromMonths, toPrice, toMonths);
  const samePeriod = fromMonths === toMonths;
  const credit = unusedValuePaise(fromPaise, periodStart, periodEnd, fromMonths, now);

  const atRenewal: ChangeQuote = {
    changeType,
    timing: 'RENEWAL',
    creditPaise: 0,
    chargePaise: 0,
    effectiveDate: periodEnd,
    newPeriodEnd: advance(periodEnd, toMonths),
  };
  if (changeType === 'DOWNGRADE' || (changeType === 'SWITCH' && !samePeriod)) return atRenewal;

  if (samePeriod) {
    const due = unusedValuePaise(toPrice - fromPaise, periodStart, periodEnd, fromMonths, now);
    return {
      changeType,
      timing: 'NOW',
      creditPaise: credit,
      chargePaise: payablePaise(due),
      effectiveDate: now,
      newPeriodEnd: periodEnd,
    };
  }

  // Unused credit covering the whole new price would need a refund or a wallet.
  if (credit >= toPrice) return atRenewal;
  return {
    changeType,
    timing: 'NOW',
    creditPaise: credit,
    chargePaise: payablePaise(toPrice - credit),
    effectiveDate: now,
    newPeriodEnd: advance(now, toMonths),
  };
}

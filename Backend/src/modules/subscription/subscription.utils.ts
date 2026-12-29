import crypto from 'crypto';
import type { BillingCycle, RenewalStatus, SubscriptionStatus } from './subscription.types';

export function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

export function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) return new Date(val).toISOString();
  return new Date().toISOString();
}

export function toNullableIso(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  const date = val instanceof Date ? val : new Date(String(val));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function generateSubscriptionNumber(): string {
  const now = new Date();
  const y = String(now.getUTCFullYear()).slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SUB-${y}${m}${d}-${rand}`;
}

/**
 * Adds a billing cycle interval in UTC while clamping month-end days (e.g., Jan 31 + 1m -> Feb 28/29).
 */
export function addBillingCycle(baseDate: Date, cycle: BillingCycle): Date {
  const year = baseDate.getUTCFullYear();
  const month = baseDate.getUTCMonth();
  const day = baseDate.getUTCDate();
  const hours = baseDate.getUTCHours();
  const minutes = baseDate.getUTCMinutes();
  const seconds = baseDate.getUTCSeconds();
  const ms = baseDate.getUTCMilliseconds();

  const targetMonthOffset = cycle === 'YEARLY' ? 12 : 1;
  const targetYear = year + Math.floor((month + targetMonthOffset) / 12);
  const targetMonth = (month + targetMonthOffset) % 12;

  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay, hours, minutes, seconds, ms));
}

export function addDays(baseDate: Date, days: number): Date {
  const next = new Date(baseDate.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function calculateDaysUntil(targetDate: Date, now = new Date()): number {
  const diffMs = targetDate.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function deriveRenewalStatus(
  renewalDate: Date,
  autoRenew: boolean,
  hasActiveCancellation: boolean,
  now = new Date(),
): RenewalStatus {
  if (hasActiveCancellation) return 'SCHEDULED_CANCELLATION';
  if (!autoRenew) return 'AUTO_RENEW_OFF';

  const days = calculateDaysUntil(renewalDate, now);
  if (days < 0) return 'OVERDUE';
  if (days === 0) return 'DUE_TODAY';
  if (days <= 7) return 'DUE_SOON';
  return 'UPCOMING';
}

/**
 * Controlled subscription lifecycle transition matrix.
 * CANCELLED is terminal so cancelled subscriptions always retain historical records cleanly.
 */
const ALLOWED_STATUS_TRANSITIONS: Record<SubscriptionStatus, SubscriptionStatus[]> = {
  PENDING: ['ACTIVE', 'EXPIRED', 'CANCELLED'],
  ACTIVE: ['EXPIRED', 'CANCELLED'],
  EXPIRED: ['ACTIVE', 'CANCELLED'],
  CANCELLED: [],
};

export function canTransitionStatus(
  from: SubscriptionStatus,
  to: SubscriptionStatus,
): boolean {
  if (from === to) return true;
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to);
}

export function resolvePlanPrice(
  plan: { monthly_price?: unknown; annual_price?: unknown; price?: unknown },
  cycle: BillingCycle,
): number {
  if (cycle === 'YEARLY') {
    const annual = toNumber(plan.annual_price);
    return annual > 0 ? annual : toNumber(plan.price) * 12;
  }
  const monthly = toNumber(plan.monthly_price);
  return monthly > 0 ? monthly : toNumber(plan.price);
}

export function normalizeMonthlyEquivalent(amount: number, cycle: BillingCycle): number {
  return cycle === 'YEARLY' ? Math.round((amount / 12) * 100) / 100 : Math.round(amount * 100) / 100;
}

export function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === '23505'
  );
}

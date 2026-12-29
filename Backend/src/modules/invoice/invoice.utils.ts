import type { InvoiceStatus } from './invoice.types';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? roundMoney(num) : 0;
}

export function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) return new Date(val).toISOString();
  return new Date().toISOString();
}

export function toNullableIso(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  const d = val instanceof Date ? val : new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const safe = roundMoney(amount);
  const symbol = currency === 'INR' ? 'INR ' : currency === 'USD' ? 'USD ' : `${currency} `;
  return `${symbol}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function deriveDaysDue(dueDate: Date, now = new Date()): {
  daysUntilDue: number;
  daysOverdue: number;
} {
  const dueStart = Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
  const nowStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.round((dueStart - nowStart) / 86_400_000);
  return {
    daysUntilDue: Math.max(0, diffDays),
    daysOverdue: diffDays < 0 ? Math.abs(diffDays) : 0,
  };
}

export function computeEffectiveStatus(
  storedStatus: InvoiceStatus,
  balanceDue: number,
  dueDate: Date,
  now = new Date(),
): InvoiceStatus {
  if (storedStatus === 'DRAFT' || storedStatus === 'CANCELLED' || storedStatus === 'PAID') {
    return storedStatus;
  }
  if (balanceDue <= 0) return 'PAID';
  const { daysOverdue } = deriveDaysDue(dueDate, now);
  if (daysOverdue > 0) return 'OVERDUE';
  return storedStatus;
}

export function isPgUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === '23505'
  );
}

export function formatSequenceNumber(prefix: string, seq: number, year = new Date().getUTCFullYear()): string {
  const cleanPrefix = prefix.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'INV';
  return `${cleanPrefix}-${year}-${String(seq).padStart(5, '0')}`;
}

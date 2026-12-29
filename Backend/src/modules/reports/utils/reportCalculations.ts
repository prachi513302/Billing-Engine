export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function toNumber(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) ? roundMoney(num) : 0;
}

export function toInt(val: unknown): number {
  const num = Math.trunc(Number(val));
  return Number.isFinite(num) ? num : 0;
}

export function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val.length > 0) {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

export function toNullableIso(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  const parsed = val instanceof Date ? val : new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function calculateGrowthPercentage(current: number, previous: number): number {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safePrevious = Number.isFinite(previous) ? previous : 0;

  if (safePrevious <= 0) {
    return safeCurrent > 0 ? 100 : 0;
  }
  return roundMoney(((safeCurrent - safePrevious) / safePrevious) * 100);
}

export function calculateSuccessRate(successful: number, total: number): number {
  if (total <= 0) return 0;
  return roundMoney((successful / total) * 100);
}

export interface DateWindow {
  startIso: string | null;
  endIso: string | null;
  prevStartIso: string;
  prevEndIso: string;
  currentStartIso: string;
  currentEndIso: string;
}

/**
 * Resolves UTC inclusive date window bounds and the matching previous comparison window.
 * When no custom range is provided, current-vs-previous compares current UTC month vs previous UTC month.
 */
export function resolveComparisonWindows(startDate?: string, endDate?: string): DateWindow {
  const now = new Date();

  if (startDate && endDate) {
    const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
    const endMs = Date.parse(`${endDate}T23:59:59.999Z`);
    const durationMs = Math.max(endMs - startMs + 1, 86_400_000);
    const prevEndMs = startMs - 1;
    const prevStartMs = prevEndMs - durationMs + 1;

    return {
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(endMs).toISOString(),
      currentStartIso: new Date(startMs).toISOString(),
      currentEndIso: new Date(endMs).toISOString(),
      prevStartIso: new Date(prevStartMs).toISOString(),
      prevEndIso: new Date(prevEndMs).toISOString(),
    };
  }

  const currentMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const prevMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const prevMonthEnd = new Date(currentMonthStart.getTime() - 1);

  return {
    startIso: startDate ? `${startDate}T00:00:00.000Z` : null,
    endIso: endDate ? `${endDate}T23:59:59.999Z` : null,
    currentStartIso: currentMonthStart.toISOString(),
    currentEndIso: new Date(nextMonthStart.getTime() - 1).toISOString(),
    prevStartIso: prevMonthStart.toISOString(),
    prevEndIso: prevMonthEnd.toISOString(),
  };
}

export function formatPeriodLabel(period: string): string {
  const parts = period.split('-');
  if (parts.length !== 2) return period;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const date = new Date(Date.UTC(year, month, 1));
  if (Number.isNaN(date.getTime())) return period;
  return date.toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const safe = roundMoney(amount);
  const symbol = currency === 'INR' ? 'INR ' : `${currency} `;
  return `${symbol}${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDisplayDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatStatusLabel(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function buildPagination(page: number, limit: number, total: number) {
  const safeLimit = Math.min(Math.max(Math.trunc(limit) || 10, 1), 100);
  const safePage = Math.max(Math.trunc(page) || 1, 1);
  return {
    page: safePage,
    limit: safeLimit,
    total,
    totalPages: Math.max(Math.ceil(total / safeLimit), 1),
  };
}

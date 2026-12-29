export function getCurrencyLocale(currency: string): string {
  const code = (currency || 'INR').toUpperCase();
  if (code === 'INR') return 'en-IN';
  if (code === 'GBP') return 'en-GB';
  if (code === 'EUR') return 'de-DE';
  return 'en-US';
}

export function formatCurrency(amount: number, currency = 'INR', maximumFractionDigits = 2): string {
  const safeCurrency = (currency || 'INR').toUpperCase();
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(getCurrencyLocale(safeCurrency), {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: safeAmount % 1 === 0 ? 0 : Math.min(2, maximumFractionDigits),
      maximumFractionDigits,
    }).format(safeAmount);
  } catch {
    return `${safeCurrency} ${safeAmount.toFixed(0)}`;
  }
}

export function getCurrencySymbol(currency = 'INR'): string {
  const safeCurrency = (currency || 'INR').toUpperCase();
  try {
    const parts = new Intl.NumberFormat(getCurrencyLocale(safeCurrency), {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: 0,
    }).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value ?? safeCurrency;
  } catch {
    return safeCurrency;
  }
}

export function formatCompactCurrency(amount: number, currency = 'INR'): string {
  const symbol = getCurrencySymbol(currency);
  if (!Number.isFinite(amount) || amount === 0) return `${symbol}0`;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  const isINR = (currency || 'INR').toUpperCase() === 'INR';

  if (isINR) {
    if (abs >= 10_000_000) return `${sign}${symbol}${(abs / 10_000_000).toFixed(1)}Cr`;
    if (abs >= 100_000) return `${sign}${symbol}${(abs / 100_000).toFixed(1)}L`;
    if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(0)}k`;
    return `${sign}${symbol}${Math.round(abs)}`;
  }

  if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(0)}k`;
  return `${sign}${symbol}${Math.round(abs)}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatShortDate(iso);
}

export function formatCount(value: number, currency = 'INR'): string {
  return (Number.isFinite(value) ? value : 0).toLocaleString(getCurrencyLocale(currency));
}

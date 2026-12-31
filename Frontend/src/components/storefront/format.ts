import type { PublicBusinessProfile, PublicOffering } from '@/types/storefront.types';

/** Owners often type their own "- " bullets; the card already draws one. */
export function cleanFeature(feature: string): string {
  return feature.replace(/^\s*[-•*]+\s*/, '');
}

export function formatMoney(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

type BillingFields = Pick<PublicOffering, 'billingIntervalUnit' | 'billingIntervalCount'>;

export function formatBillingInterval(offering: BillingFields): string {
  const unit = offering.billingIntervalUnit === 'YEAR' ? 'year' : 'month';
  const count = offering.billingIntervalCount ?? 1;
  return count === 1 ? `/${unit}` : `/${count} ${unit}s`;
}

export function formatBillingLabel(offering: BillingFields): string {
  const unit = offering.billingIntervalUnit === 'YEAR' ? 'Yearly' : 'Monthly';
  const count = offering.billingIntervalCount ?? 1;
  if (count === 1) return `Billed ${unit}`;
  const baseUnit = offering.billingIntervalUnit === 'YEAR' ? 'years' : 'months';
  return `Billed every ${count} ${baseUnit}`;
}

export function formatAccessLabel(offering: PublicOffering): string | null {
  if (offering.type !== 'ONE_TIME') return null;
  if (offering.accessType === 'FIXED_DURATION') {
    return offering.accessDurationDays
      ? `${offering.accessDurationDays}-day access`
      : 'Fixed duration access';
  }
  if (offering.accessType === 'SERVICE_DELIVERY') {
    return 'Service delivery';
  }
  return 'Lifetime access';
}

export function formatBusinessLocation(business: PublicBusinessProfile): string {
  return [business.city, business.state, business.country]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(', ');
}

export function getBusinessInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'B';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function formatDisplayDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/** Prevents open redirects: only allows paths strictly inside this business storefront. */
export function sanitizeStoreNextPath(slug: string, candidate: string | null | undefined): string {
  const fallback = `/store/${slug}`;
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  const prefix = `/store/${slug}`;
  if (
    trimmed.startsWith(`${prefix}/`) ||
    trimmed === prefix
  ) {
    if (trimmed.includes('//') || trimmed.includes('\\')) return fallback;
    return trimmed;
  }
  return fallback;
}

export function buildGetStartedHref(slug: string, offering: Pick<PublicOffering, 'id' | 'type'>): string {
  const params = new URLSearchParams({
    offering: offering.id,
    type: offering.type,
  });
  return `/store/${slug}/get-started?${params.toString()}`;
}

import type { Offering, OfferingSection } from '@/types/business/offering.types';
import { formatCurrency } from '@/utils/business/format';

export interface SectionConfig {
  section: OfferingSection;
  href: string;
  tab: string;
  title: string;
  subtitle: string;
  noun: string;
  addLabel: string;
  nameLabel: string;
  hasCategory: boolean;
  hasImage: boolean;
  summaryHeading: string;
  summary: (offering: Offering) => string;
}

function interval(o: Offering): string {
  const unit = o.billingIntervalUnit === 'YEAR' ? 'year' : 'month';
  return o.billingIntervalCount === 1 ? unit : `${o.billingIntervalCount} ${unit}s`;
}

export const SECTIONS: Record<OfferingSection, SectionConfig> = {
  'free-trials': {
    section: 'free-trials',
    href: '/dashboard/business/offerings/free-trials',
    tab: 'Free Trial – 14 Days',
    title: 'Free Trial – 14 Days',
    subtitle: 'Products and services your customers can try for 14 days.',
    noun: 'trial offering',
    addLabel: 'Add New',
    nameLabel: 'Product/Service Name',
    hasCategory: true,
    hasImage: true,
    summaryHeading: 'Trial',
    summary: (o) =>
      o.availableFrom || o.availableUntil
        ? `14 days · available ${o.availableFrom ?? 'now'} to ${o.availableUntil ?? 'open-ended'}`
        : '14 days · always available',
  },
  'subscription-plans': {
    section: 'subscription-plans',
    href: '/dashboard/business/offerings/subscription-plans',
    tab: 'Subscription Plans',
    title: 'Subscription Plans',
    subtitle: 'Recurring plans you offer to your customers.',
    noun: 'subscription plan',
    addLabel: 'Add New',
    nameLabel: 'Plan Name',
    hasCategory: false,
    hasImage: false,
    summaryHeading: 'Price',
    summary: (o) => `${formatCurrency(o.price ?? 0, o.currency)} / ${interval(o)}`,
  },
  'one-time': {
    section: 'one-time',
    href: '/dashboard/business/offerings/one-time-payments',
    tab: 'One-Time Payments',
    title: 'One-Time Payments',
    subtitle: 'Products and services bought with a single payment.',
    noun: 'one-time offering',
    addLabel: 'Add New',
    nameLabel: 'Product/Service Name',
    hasCategory: true,
    hasImage: true,
    summaryHeading: 'Price & access',
    summary: (o) => {
      const access =
        o.accessType === 'FIXED_DURATION'
          ? `${o.accessDurationDays} days access`
          : o.accessType === 'SERVICE_DELIVERY'
            ? 'Service delivery'
            : 'Lifetime access';
      return `${formatCurrency(o.price ?? 0, o.currency)} · ${access}`;
    },
  },
};

import { deleteCache, deleteCacheByPattern } from '../../config/redis-cache';
import type { RevenuePeriod } from './admin-dashboard.types';

export const DASHBOARD_CACHE_KEYS = {
  overview: 'admin:dashboard:overview',
  subscriptions: 'admin:dashboard:subscriptions',
  revenue: (period: RevenuePeriod) => `admin:dashboard:revenue:${period}`,
  recentBusinesses: (limit: number) => `admin:dashboard:recent-businesses:${limit}`,
  recentTransactions: (limit: number) => `admin:dashboard:recent-transactions:${limit}`,
  patterns: {
    revenue: 'admin:dashboard:revenue:*',
    recentBusinesses: 'admin:dashboard:recent-businesses:*',
    recentTransactions: 'admin:dashboard:recent-transactions:*',
  },
} as const;

const KNOWN_REVENUE_PERIODS: RevenuePeriod[] = ['7days', '30days', '6months', '1year'];

/**
 * Business created or updated -> invalidate Overview and all Recent Businesses limit keys.
 */
export async function invalidateBusinessDashboardCache(): Promise<void> {
  await Promise.allSettled([
    deleteCache(DASHBOARD_CACHE_KEYS.overview),
    deleteCacheByPattern(DASHBOARD_CACHE_KEYS.patterns.recentBusinesses),
  ]);
}

/**
 * Subscription created, updated, or cancelled -> invalidate Overview and Subscription Distribution.
 */
export async function invalidateSubscriptionDashboardCache(): Promise<void> {
  await Promise.allSettled([
    deleteCache(DASHBOARD_CACHE_KEYS.overview),
    deleteCache(DASHBOARD_CACHE_KEYS.subscriptions),
  ]);
}

/**
 * Successful platform payment or payment refunded/status changed ->
 * invalidate Overview, all Revenue period keys, and all Recent Transactions limit keys.
 */
export async function invalidatePaymentDashboardCache(): Promise<void> {
  await Promise.allSettled([
    deleteCache(DASHBOARD_CACHE_KEYS.overview),
    ...KNOWN_REVENUE_PERIODS.map((period) =>
      deleteCache(DASHBOARD_CACHE_KEYS.revenue(period)),
    ),
    deleteCacheByPattern(DASHBOARD_CACHE_KEYS.patterns.revenue),
    deleteCacheByPattern(DASHBOARD_CACHE_KEYS.patterns.recentTransactions),
  ]);
}

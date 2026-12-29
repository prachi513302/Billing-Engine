import { apiRequest } from '@/lib/api-client';
import type {
  DashboardOverview,
  RecentBusiness,
  RecentTransaction,
  RevenueOverview,
  RevenuePeriod,
  SubscriptionDistribution,
} from '@/types/admin-dashboard.types';

/**
 * Super Admin Dashboard API client.
 * Reuses the existing `apiRequest` helper so JWT Bearer auth, HTTP-only cookies,
 * and automatic 401 refresh rotation stay unified across the app.
 */
export const adminDashboardApi = {
  async getOverview(): Promise<DashboardOverview> {
    const res = await apiRequest<DashboardOverview>('/admin/dashboard/overview', {
      method: 'GET',
    });
    return res.data;
  },

  async getRevenue(period: RevenuePeriod): Promise<RevenueOverview> {
    const res = await apiRequest<RevenueOverview>(
      `/admin/dashboard/revenue?period=${encodeURIComponent(period)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getSubscriptions(): Promise<SubscriptionDistribution> {
    const res = await apiRequest<SubscriptionDistribution>('/admin/dashboard/subscriptions', {
      method: 'GET',
    });
    return res.data;
  },

  async getRecentBusinesses(limit = 10): Promise<RecentBusiness[]> {
    const res = await apiRequest<{ businesses: RecentBusiness[] }>(
      `/admin/dashboard/recent-businesses?limit=${encodeURIComponent(String(limit))}`,
      { method: 'GET' },
    );
    return res.data.businesses;
  },

  async getRecentTransactions(limit = 10): Promise<RecentTransaction[]> {
    const res = await apiRequest<{ transactions: RecentTransaction[] }>(
      `/admin/dashboard/recent-transactions?limit=${encodeURIComponent(String(limit))}`,
      { method: 'GET' },
    );
    return res.data.transactions;
  },
};

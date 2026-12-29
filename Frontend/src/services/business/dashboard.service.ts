import { apiRequest } from '@/lib/api-client';
import type {
  BusinessDashboardAnalytics,
  BusinessDashboardOverview,
  BusinessNotificationsResponse,
  BusinessRecentActivity,
  BusinessSubscriptionInfo,
  DateRangeFilter,
} from '@/types/business/dashboard.types';

const BASE_PATH = '/business/dashboard';

export const businessDashboardService = {
  async getOverview(): Promise<BusinessDashboardOverview> {
    const res = await apiRequest<BusinessDashboardOverview>(`${BASE_PATH}/overview`, {
      method: 'GET',
    });
    return res.data;
  },

  async getAnalytics(filter: DateRangeFilter): Promise<BusinessDashboardAnalytics> {
    const params = new URLSearchParams();
    params.set('period', filter.period);
    if (filter.period === 'custom' && filter.startDate && filter.endDate) {
      params.set('startDate', filter.startDate);
      params.set('endDate', filter.endDate);
    }

    const res = await apiRequest<BusinessDashboardAnalytics>(
      `${BASE_PATH}/analytics?${params.toString()}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getRecentActivity(limit = 8): Promise<BusinessRecentActivity> {
    const res = await apiRequest<BusinessRecentActivity>(
      `${BASE_PATH}/recent-activity?limit=${limit}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getSubscription(): Promise<BusinessSubscriptionInfo | null> {
    const res = await apiRequest<{ subscription: BusinessSubscriptionInfo | null }>(
      `${BASE_PATH}/subscription`,
      { method: 'GET' },
    );
    return res.data.subscription;
  },

  async getNotifications(limit = 10): Promise<BusinessNotificationsResponse> {
    const res = await apiRequest<BusinessNotificationsResponse>(
      `${BASE_PATH}/notifications?limit=${limit}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async markNotificationRead(id: string): Promise<void> {
    await apiRequest(`${BASE_PATH}/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  },

  async markAllNotificationsRead(): Promise<void> {
    await apiRequest(`${BASE_PATH}/notifications/read-all`, {
      method: 'POST',
    });
  },
};

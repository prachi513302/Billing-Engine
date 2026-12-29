import { apiRequest } from '@/lib/api-client';
import type {
  CancelSubscriptionPayload,
  CancellationListParams,
  CancellationListResponse,
  ChangeListParams,
  ChangeListResponse,
  CreateSubscriptionPayload,
  CustomerOption,
  HistoryListParams,
  HistoryListResponse,
  PlanChangePayload,
  RenewalListParams,
  RenewalListResponse,
  SubscriptionCancellationItem,
  SubscriptionChangeItem,
  SubscriptionDashboardStats,
  SubscriptionDetails,
  SubscriptionHistoryItem,
  SubscriptionListParams,
  SubscriptionListResponse,
  SubscriptionStatus,
  SubscriptionSummary,
  UpdateSubscriptionPayload,
} from '@/types/subscription.types';

function buildSubscriptionQuery(params: SubscriptionListParams = {}): string {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.status && params.status !== 'ALL') query.set('status', params.status);
  if (params.planId) query.set('planId', params.planId);
  if (params.billingCycle && params.billingCycle !== 'ALL') {
    query.set('billingCycle', params.billingCycle);
  }
  if (params.startDate) query.set('startDate', params.startDate);
  if (params.endDate) query.set('endDate', params.endDate);
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

const STATUS_ENDPOINT: Record<SubscriptionStatus, string> = {
  ACTIVE: '/admin/subscriptions/active',
  PENDING: '/admin/subscriptions/pending',
  EXPIRED: '/admin/subscriptions/expired',
  CANCELLED: '/admin/subscriptions/cancelled',
};

/**
 * Super Admin Subscription Management API client.
 * Reuses the existing `apiRequest` helper for unified JWT authentication and refresh handling.
 */
export const subscriptionService = {
  async getDashboardStats(): Promise<SubscriptionDashboardStats> {
    const res = await apiRequest<SubscriptionDashboardStats>(
      '/admin/subscriptions/dashboard/stats',
      { method: 'GET' },
    );
    return res.data;
  },

  async listSubscriptions(params: SubscriptionListParams = {}): Promise<SubscriptionListResponse> {
    const res = await apiRequest<SubscriptionListResponse>(
      `/admin/subscriptions${buildSubscriptionQuery(params)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async listByStatus(
    status: SubscriptionStatus,
    params: SubscriptionListParams = {},
  ): Promise<SubscriptionListResponse> {
    const endpoint = STATUS_ENDPOINT[status];
    const cleanParams: SubscriptionListParams = { ...params, status: 'ALL' };
    const res = await apiRequest<SubscriptionListResponse>(
      `${endpoint}${buildSubscriptionQuery(cleanParams)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getSubscriptionDetails(id: string): Promise<SubscriptionDetails> {
    const res = await apiRequest<SubscriptionDetails>(
      `/admin/subscriptions/${encodeURIComponent(id)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async createSubscription(payload: CreateSubscriptionPayload): Promise<SubscriptionSummary> {
    const res = await apiRequest<{ subscription: SubscriptionSummary }>(
      '/admin/subscriptions',
      {
        method: 'POST',
        body: payload,
      },
    );
    return res.data.subscription;
  },

  async updateSubscription(
    id: string,
    payload: UpdateSubscriptionPayload,
  ): Promise<SubscriptionSummary> {
    const res = await apiRequest<{ subscription: SubscriptionSummary }>(
      `/admin/subscriptions/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
    return res.data.subscription;
  },

  async listRenewals(params: RenewalListParams = {}): Promise<RenewalListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.range) query.set('range', params.range);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    if (params.autoRenew && params.autoRenew !== 'ALL') query.set('autoRenew', params.autoRenew);
    if (params.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();

    const res = await apiRequest<RenewalListResponse>(
      `/admin/subscriptions/renewals${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getRenewalHistory(id: string): Promise<SubscriptionHistoryItem[]> {
    const res = await apiRequest<{ history: SubscriptionHistoryItem[] }>(
      `/admin/subscriptions/${encodeURIComponent(id)}/renewal-history`,
      { method: 'GET' },
    );
    return res.data.history;
  },

  async updateAutoRenew(
    id: string,
    autoRenew: boolean,
    reason?: string,
  ): Promise<SubscriptionSummary> {
    const res = await apiRequest<{ subscription: SubscriptionSummary }>(
      `/admin/subscriptions/${encodeURIComponent(id)}/auto-renew`,
      {
        method: 'PATCH',
        body: { autoRenew, ...(reason ? { reason } : {}) },
      },
    );
    return res.data.subscription;
  },

  async getHistory(id: string): Promise<SubscriptionHistoryItem[]> {
    const res = await apiRequest<{ history: SubscriptionHistoryItem[] }>(
      `/admin/subscriptions/${encodeURIComponent(id)}/history`,
      { method: 'GET' },
    );
    return res.data.history;
  },

  async listGlobalHistory(params: HistoryListParams = {}): Promise<HistoryListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.eventType && params.eventType !== 'ALL') query.set('eventType', params.eventType);
    if (params.search?.trim()) query.set('search', params.search.trim());
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    const qs = query.toString();

    const res = await apiRequest<HistoryListResponse>(
      `/admin/subscriptions/history${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async upgradeSubscription(
    id: string,
    payload: PlanChangePayload,
  ): Promise<{ subscription: SubscriptionSummary; change: SubscriptionChangeItem }> {
    const res = await apiRequest<{
      subscription: SubscriptionSummary;
      change: SubscriptionChangeItem;
    }>(`/admin/subscriptions/${encodeURIComponent(id)}/upgrade`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async downgradeSubscription(
    id: string,
    payload: PlanChangePayload,
  ): Promise<{ subscription: SubscriptionSummary; change: SubscriptionChangeItem }> {
    const res = await apiRequest<{
      subscription: SubscriptionSummary;
      change: SubscriptionChangeItem;
    }>(`/admin/subscriptions/${encodeURIComponent(id)}/downgrade`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async getChanges(id: string): Promise<SubscriptionChangeItem[]> {
    const res = await apiRequest<{ changes: SubscriptionChangeItem[] }>(
      `/admin/subscriptions/${encodeURIComponent(id)}/changes`,
      { method: 'GET' },
    );
    return res.data.changes;
  },

  async getPendingChanges(id: string): Promise<SubscriptionChangeItem[]> {
    const res = await apiRequest<{ changes: SubscriptionChangeItem[] }>(
      `/admin/subscriptions/${encodeURIComponent(id)}/pending-changes`,
      { method: 'GET' },
    );
    return res.data.changes;
  },

  async listGlobalChanges(params: ChangeListParams = {}): Promise<ChangeListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.changeType && params.changeType !== 'ALL') {
      query.set('changeType', params.changeType);
    }
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();

    const res = await apiRequest<ChangeListResponse>(
      `/admin/subscriptions/changes${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async cancelSubscription(
    id: string,
    payload: CancelSubscriptionPayload,
  ): Promise<{ subscription: SubscriptionSummary; cancellation: SubscriptionCancellationItem }> {
    const res = await apiRequest<{
      subscription: SubscriptionSummary;
      cancellation: SubscriptionCancellationItem;
    }>(`/admin/subscriptions/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async listCancellations(params: CancellationListParams = {}): Promise<CancellationListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.cancellationType && params.cancellationType !== 'ALL') {
      query.set('cancellationType', params.cancellationType);
    }
    if (params.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();

    const res = await apiRequest<CancellationListResponse>(
      `/admin/subscriptions/cancellations${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getCancellationDetails(id: string): Promise<{
    cancellations: SubscriptionCancellationItem[];
    latest: SubscriptionCancellationItem | null;
  }> {
    const res = await apiRequest<{
      cancellations: SubscriptionCancellationItem[];
      latest: SubscriptionCancellationItem | null;
    }>(`/admin/subscriptions/${encodeURIComponent(id)}/cancellation`, {
      method: 'GET',
    });
    return res.data;
  },

  async listCustomerOptions(businessId?: string): Promise<CustomerOption[]> {
    const qs = businessId ? `?businessId=${encodeURIComponent(businessId)}` : '';
    const res = await apiRequest<{ customers: CustomerOption[] }>(
      `/admin/subscriptions/options/customers${qs}`,
      { method: 'GET' },
    );
    return res.data.customers;
  },
};

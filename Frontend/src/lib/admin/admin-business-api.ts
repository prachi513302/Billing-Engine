import { apiRequest } from '@/lib/api-client';
import type {
  BusinessActivityItem,
  BusinessDetails,
  BusinessListQueryParams,
  BusinessListResponse,
  BusinessRegistrationHistory,
  BusinessSubscription,
  UpdateBusinessStatusPayload,
} from '@/types/admin/admin-business.types';

/**
 * Super Admin Business Management API client.
 * Reuses the existing `apiRequest` helper so JWT auth and refresh handling remain unified.
 */
export const adminBusinessApi = {
  async listBusinesses(params: BusinessListQueryParams = {}): Promise<BusinessListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search?.trim()) query.set('search', params.search.trim());
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.startDate) query.set('startDate', params.startDate);
    if (params.endDate) query.set('endDate', params.endDate);
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.sortOrder) query.set('sortOrder', params.sortOrder);

    const qs = query.toString();
    const res = await apiRequest<BusinessListResponse>(
      `/admin/businesses${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getBusinessDetails(businessId: string): Promise<BusinessDetails> {
    const res = await apiRequest<{ business: BusinessDetails }>(
      `/admin/businesses/${encodeURIComponent(businessId)}`,
      { method: 'GET' },
    );
    return res.data.business;
  },

  async getBusinessSubscription(businessId: string): Promise<BusinessSubscription | null> {
    const res = await apiRequest<{ subscription: BusinessSubscription | null }>(
      `/admin/businesses/${encodeURIComponent(businessId)}/subscription`,
      { method: 'GET' },
    );
    return res.data.subscription;
  },

  async getBusinessActivity(businessId: string): Promise<BusinessActivityItem[]> {
    const res = await apiRequest<{ activities: BusinessActivityItem[] }>(
      `/admin/businesses/${encodeURIComponent(businessId)}/activity`,
      { method: 'GET' },
    );
    return res.data.activities;
  },

  async getRegistrationHistory(businessId: string): Promise<BusinessRegistrationHistory> {
    const res = await apiRequest<{ history: BusinessRegistrationHistory }>(
      `/admin/businesses/${encodeURIComponent(businessId)}/history`,
      { method: 'GET' },
    );
    return res.data.history;
  },

  async updateBusinessStatus(
    businessId: string,
    payload: UpdateBusinessStatusPayload,
  ): Promise<BusinessDetails> {
    const res = await apiRequest<{ business: BusinessDetails }>(
      `/admin/businesses/${encodeURIComponent(businessId)}/status`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
    return res.data.business;
  },
};

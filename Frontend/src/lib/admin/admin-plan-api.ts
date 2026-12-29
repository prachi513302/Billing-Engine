import { apiRequest } from '@/lib/api-client';
import type {
  Plan,
  PlanListQueryParams,
  PlanListResponse,
  PlanPayload,
  PlanStats,
  PlanStatus,
  PlanSubscriber,
} from '@/types/admin/admin-plan.types';

/**
 * Super Admin Plan Management API client.
 * Reuses the existing `apiRequest` helper so JWT auth and refresh handling remain unified.
 */
export const adminPlanApi = {
  async getStats(): Promise<PlanStats> {
    const res = await apiRequest<PlanStats>('/admin/plans/stats', { method: 'GET' });
    return res.data;
  },

  async listPlans(params: PlanListQueryParams = {}): Promise<PlanListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search?.trim()) query.set('search', params.search.trim());
    if (params.category && params.category !== 'ALL_CATEGORIES') {
      query.set('category', params.category);
    }
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.minPrice !== undefined && params.minPrice !== '') {
      query.set('minPrice', params.minPrice);
    }
    if (params.maxPrice !== undefined && params.maxPrice !== '') {
      query.set('maxPrice', params.maxPrice);
    }
    if (params.sortBy) query.set('sortBy', params.sortBy);
    if (params.sortOrder) query.set('sortOrder', params.sortOrder);

    const qs = query.toString();
    const res = await apiRequest<PlanListResponse>(`/admin/plans${qs ? `?${qs}` : ''}`, {
      method: 'GET',
    });
    return res.data;
  },

  async getPlan(planId: string): Promise<Plan> {
    const res = await apiRequest<{ plan: Plan }>(
      `/admin/plans/${encodeURIComponent(planId)}`,
      { method: 'GET' },
    );
    return res.data.plan;
  },

  async createPlan(payload: PlanPayload): Promise<Plan> {
    const res = await apiRequest<{ plan: Plan }>('/admin/plans', {
      method: 'POST',
      body: payload,
    });
    return res.data.plan;
  },

  async updatePlan(planId: string, payload: Partial<PlanPayload>): Promise<Plan> {
    const res = await apiRequest<{ plan: Plan }>(
      `/admin/plans/${encodeURIComponent(planId)}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
    return res.data.plan;
  },

  async updatePlanStatus(planId: string, status: PlanStatus, reason?: string): Promise<Plan> {
    const res = await apiRequest<{ plan: Plan }>(
      `/admin/plans/${encodeURIComponent(planId)}/status`,
      {
        method: 'PATCH',
        body: { status, ...(reason ? { reason } : {}) },
      },
    );
    return res.data.plan;
  },

  async getPlanBusinesses(planId: string): Promise<PlanSubscriber[]> {
    const res = await apiRequest<{ businesses: PlanSubscriber[] }>(
      `/admin/plans/${encodeURIComponent(planId)}/businesses`,
      { method: 'GET' },
    );
    return res.data.businesses;
  },
};

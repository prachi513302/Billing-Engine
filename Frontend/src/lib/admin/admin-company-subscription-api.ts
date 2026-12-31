import { apiRequest } from '@/lib/api-client';
import type {
  CompanySubscriptionDetails,
  CompanySubscriptionOverview,
  CompanySubscriptionQueryParams,
} from '@/types/admin/admin-company-subscription.types';

export const adminCompanySubscriptionApi = {
  async list(params: CompanySubscriptionQueryParams = {}): Promise<CompanySubscriptionOverview> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search?.trim()) query.set('search', params.search.trim());

    const qs = query.toString();
    const res = await apiRequest<CompanySubscriptionOverview>(
      `/admin/company-subscriptions${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async details(businessId: string): Promise<CompanySubscriptionDetails> {
    const res = await apiRequest<CompanySubscriptionDetails>(
      `/admin/company-subscriptions/${encodeURIComponent(businessId)}`,
      { method: 'GET' },
    );
    return res.data;
  },
};

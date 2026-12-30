import { apiRequest } from '@/lib/api-client';
import type {
  CustomerTrialRecord,
  StartTrialResponse,
  StoreContactPayload,
  StoreCustomerRegisterPayload,
  StoreCustomerRegisterResponse,
  StorefrontHomeData,
  StorefrontOfferingDetailData,
  StorefrontPricingData,
  StorefrontServicesData,
} from '@/types/storefront.types';

const storePath = (slug: string, suffix = '') =>
  `/store/${encodeURIComponent(slug)}${suffix}`;

export interface ServicesQueryParams {
  search?: string;
  category?: string;
  type?: 'ALL' | 'FREE_TRIAL' | 'ONE_TIME';
  page?: number;
  limit?: number;
}

export const storefrontApi = {
  async getHome(slug: string): Promise<StorefrontHomeData> {
    return (
      await apiRequest<StorefrontHomeData>(storePath(slug), {
        method: 'GET',
        skipAuth: true,
      })
    ).data;
  },

  async listServices(
    slug: string,
    params: ServicesQueryParams = {},
  ): Promise<StorefrontServicesData> {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set('search', params.search.trim());
    if (params.category?.trim()) query.set('category', params.category.trim());
    if (params.type && params.type !== 'ALL') query.set('type', params.type);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return (
      await apiRequest<StorefrontServicesData>(
        storePath(slug, `/services${qs ? `?${qs}` : ''}`),
        { method: 'GET', skipAuth: true },
      )
    ).data;
  },

  async getOfferingDetail(
    slug: string,
    offeringId: string,
  ): Promise<StorefrontOfferingDetailData> {
    return (
      await apiRequest<StorefrontOfferingDetailData>(
        storePath(slug, `/services/${encodeURIComponent(offeringId)}`),
        { method: 'GET', skipAuth: true },
      )
    ).data;
  },

  async getPricing(slug: string): Promise<StorefrontPricingData> {
    return (
      await apiRequest<StorefrontPricingData>(storePath(slug, '/pricing'), {
        method: 'GET',
        skipAuth: true,
      })
    ).data;
  },

  async submitContact(slug: string, payload: StoreContactPayload) {
    return (
      await apiRequest<{ received: boolean; businessName: string }>(
        storePath(slug, '/contact'),
        {
          method: 'POST',
          body: payload,
          skipAuth: true,
        },
      )
    );
  },

  async registerCustomer(
    slug: string,
    payload: StoreCustomerRegisterPayload,
  ): Promise<StoreCustomerRegisterResponse> {
    return (
      await apiRequest<StoreCustomerRegisterResponse>(
        storePath(slug, '/auth/register'),
        {
          method: 'POST',
          body: payload,
          skipAuth: true,
        },
      )
    ).data;
  },

  async getMyTrials(slug: string): Promise<CustomerTrialRecord[]> {
    return (
      await apiRequest<{ trials: CustomerTrialRecord[] }>(
        storePath(slug, '/my-trials'),
        { method: 'GET' },
      )
    ).data.trials;
  },

  async startFreeTrial(slug: string, offeringId: string): Promise<StartTrialResponse> {
    return (
      await apiRequest<StartTrialResponse>(
        storePath(slug, `/offerings/${encodeURIComponent(offeringId)}/start-trial`),
        { method: 'POST' },
      )
    ).data;
  },
};

/** Resolves backend-hosted /uploads/... URLs against the API origin. */
export function storefrontImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const api = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';
  try {
    return new URL(path, api).toString();
  } catch {
    return null;
  }
}

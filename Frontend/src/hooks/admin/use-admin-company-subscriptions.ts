'use client';

import { useQuery } from '@tanstack/react-query';
import { adminCompanySubscriptionApi } from '@/lib/admin/admin-company-subscription-api';
import type { CompanySubscriptionQueryParams } from '@/types/admin/admin-company-subscription.types';

export const ADMIN_COMPANY_SUBSCRIPTION_QUERY_KEYS = {
  all: ['admin', 'company-subscriptions'] as const,
  list: (params: CompanySubscriptionQueryParams) =>
    ['admin', 'company-subscriptions', 'list', params] as const,
  details: (businessId: string) =>
    ['admin', 'company-subscriptions', 'details', businessId] as const,
};

export function useCompanySubscriptions(
  params: CompanySubscriptionQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: ADMIN_COMPANY_SUBSCRIPTION_QUERY_KEYS.list(params),
    queryFn: () => adminCompanySubscriptionApi.list(params),
    enabled,
    staleTime: 30 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useCompanySubscriptionDetails(businessId: string, enabled = true) {
  return useQuery({
    queryKey: ADMIN_COMPANY_SUBSCRIPTION_QUERY_KEYS.details(businessId),
    queryFn: () => adminCompanySubscriptionApi.details(businessId),
    enabled: enabled && Boolean(businessId),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

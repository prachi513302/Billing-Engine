'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ADMIN_DASHBOARD_QUERY_KEYS } from '@/hooks/use-admin-dashboard';
import { adminBusinessApi } from '@/lib/admin/admin-business-api';
import type {
  BusinessListQueryParams,
  UpdateBusinessStatusPayload,
} from '@/types/admin/admin-business.types';

export const ADMIN_BUSINESS_QUERY_KEYS = {
  all: ['admin', 'businesses'] as const,
  list: (params: BusinessListQueryParams) => ['admin', 'businesses', 'list', params] as const,
  details: (businessId: string) => ['admin', 'businesses', 'details', businessId] as const,
  subscription: (businessId: string) =>
    ['admin', 'businesses', 'subscription', businessId] as const,
  activity: (businessId: string) => ['admin', 'businesses', 'activity', businessId] as const,
  history: (businessId: string) => ['admin', 'businesses', 'history', businessId] as const,
};

export function useAdminBusinesses(params: BusinessListQueryParams, enabled = true) {
  return useQuery({
    queryKey: ADMIN_BUSINESS_QUERY_KEYS.list(params),
    queryFn: () => adminBusinessApi.listBusinesses(params),
    enabled,
    staleTime: 30 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useBusinessDetails(businessId: string, enabled = true) {
  return useQuery({
    queryKey: ADMIN_BUSINESS_QUERY_KEYS.details(businessId),
    queryFn: () => adminBusinessApi.getBusinessDetails(businessId),
    enabled: enabled && Boolean(businessId),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useBusinessSubscription(businessId: string, enabled = true) {
  return useQuery({
    queryKey: ADMIN_BUSINESS_QUERY_KEYS.subscription(businessId),
    queryFn: () => adminBusinessApi.getBusinessSubscription(businessId),
    enabled: enabled && Boolean(businessId),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useBusinessActivity(businessId: string, enabled = true) {
  return useQuery({
    queryKey: ADMIN_BUSINESS_QUERY_KEYS.activity(businessId),
    queryFn: () => adminBusinessApi.getBusinessActivity(businessId),
    enabled: enabled && Boolean(businessId),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useBusinessHistory(businessId: string, enabled = true) {
  return useQuery({
    queryKey: ADMIN_BUSINESS_QUERY_KEYS.history(businessId),
    queryFn: () => adminBusinessApi.getRegistrationHistory(businessId),
    enabled: enabled && Boolean(businessId),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useUpdateBusinessStatus(businessId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateBusinessStatusPayload) =>
      adminBusinessApi.updateBusinessStatus(businessId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(ADMIN_BUSINESS_QUERY_KEYS.details(businessId), updated);
      void queryClient.invalidateQueries({ queryKey: ADMIN_BUSINESS_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEYS.all });
    },
  });
}

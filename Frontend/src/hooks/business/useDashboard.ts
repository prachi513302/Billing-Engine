'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { businessDashboardService } from '@/services/business/dashboard.service';
import type { DateRangeFilter } from '@/types/business/dashboard.types';

export const BUSINESS_DASHBOARD_QUERY_KEYS = {
  all: ['business', 'dashboard'] as const,
  overview: ['business', 'dashboard', 'overview'] as const,
  analytics: (filter: DateRangeFilter) =>
    [
      'business',
      'dashboard',
      'analytics',
      filter.period,
      filter.startDate ?? '',
      filter.endDate ?? '',
    ] as const,
  recentActivity: (limit: number) =>
    ['business', 'dashboard', 'recent-activity', limit] as const,
  subscription: ['business', 'dashboard', 'subscription'] as const,
  notifications: (limit: number) =>
    ['business', 'dashboard', 'notifications', limit] as const,
};

/** Keeps the dashboard current while customers are buying. */
const LIVE = { staleTime: 0, refetchInterval: 30 * 1000, refetchOnWindowFocus: true } as const;

export function useBusinessOverview(enabled = true) {
  return useQuery({
    queryKey: BUSINESS_DASHBOARD_QUERY_KEYS.overview,
    queryFn: () => businessDashboardService.getOverview(),
    enabled,
    ...LIVE,
  });
}

export function useBusinessAnalytics(filter: DateRangeFilter, enabled = true) {
  const customReady =
    filter.period !== 'custom' || Boolean(filter.startDate && filter.endDate);

  return useQuery({
    queryKey: BUSINESS_DASHBOARD_QUERY_KEYS.analytics(filter),
    queryFn: () => businessDashboardService.getAnalytics(filter),
    enabled: enabled && customReady,
    ...LIVE,
  });
}

export function useBusinessRecentActivity(limit = 8, enabled = true) {
  return useQuery({
    queryKey: BUSINESS_DASHBOARD_QUERY_KEYS.recentActivity(limit),
    queryFn: () => businessDashboardService.getRecentActivity(limit),
    enabled,
    ...LIVE,
  });
}

export function useBusinessSubscription(enabled = true) {
  return useQuery({
    queryKey: BUSINESS_DASHBOARD_QUERY_KEYS.subscription,
    queryFn: () => businessDashboardService.getSubscription(),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useBusinessNotifications(limit = 10, enabled = true) {
  return useQuery({
    queryKey: BUSINESS_DASHBOARD_QUERY_KEYS.notifications(limit),
    queryFn: () => businessDashboardService.getNotifications(limit),
    enabled,
    staleTime: 30 * 1000,
    refetchInterval: enabled ? 60 * 1000 : false,
    refetchOnWindowFocus: false,
  });
}

export function useMarkBusinessNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => businessDashboardService.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['business', 'dashboard', 'notifications'],
      });
    },
  });
}

export function useMarkAllBusinessNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => businessDashboardService.markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['business', 'dashboard', 'notifications'],
      });
    },
  });
}

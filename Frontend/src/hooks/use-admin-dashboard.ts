'use client';

import { useQuery } from '@tanstack/react-query';
import { adminDashboardApi } from '@/lib/admin-dashboard-api';
import type { RevenuePeriod } from '@/types/admin-dashboard.types';

export const ADMIN_DASHBOARD_QUERY_KEYS = {
  all: ['admin', 'dashboard'] as const,
  overview: ['admin', 'dashboard', 'overview'] as const,
  revenue: (period: RevenuePeriod) => ['admin', 'dashboard', 'revenue', period] as const,
  subscriptions: ['admin', 'dashboard', 'subscriptions'] as const,
  recentBusinesses: (limit: number) =>
    ['admin', 'dashboard', 'recent-businesses', limit] as const,
  recentTransactions: (limit: number) =>
    ['admin', 'dashboard', 'recent-transactions', limit] as const,
};

export function useDashboardOverview(enabled = true) {
  return useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.overview,
    queryFn: () => adminDashboardApi.getOverview(),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useRevenueOverview(period: RevenuePeriod, enabled = true) {
  return useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.revenue(period),
    queryFn: () => adminDashboardApi.getRevenue(period),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useSubscriptionDistribution(enabled = true) {
  return useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.subscriptions,
    queryFn: () => adminDashboardApi.getSubscriptions(),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useRecentBusinesses(limit = 10, enabled = true) {
  return useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.recentBusinesses(limit),
    queryFn: () => adminDashboardApi.getRecentBusinesses(limit),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useRecentTransactions(limit = 10, enabled = true) {
  return useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.recentTransactions(limit),
    queryFn: () => adminDashboardApi.getRecentTransactions(limit),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

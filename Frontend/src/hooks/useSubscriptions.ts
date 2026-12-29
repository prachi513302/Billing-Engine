'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ADMIN_DASHBOARD_QUERY_KEYS } from '@/hooks/use-admin-dashboard';
import { ADMIN_PLAN_QUERY_KEYS } from '@/hooks/admin/use-admin-plans';
import { subscriptionService } from '@/services/subscription.service';
import type {
  CancelSubscriptionPayload,
  CancellationListParams,
  ChangeListParams,
  CreateSubscriptionPayload,
  HistoryListParams,
  PlanChangePayload,
  RenewalListParams,
  SubscriptionListParams,
  SubscriptionStatus,
  UpdateSubscriptionPayload,
} from '@/types/subscription.types';

export const SUBSCRIPTION_QUERY_KEYS = {
  all: ['admin', 'subscriptions'] as const,
  stats: ['admin', 'subscriptions', 'stats'] as const,
  list: (params: SubscriptionListParams) => ['admin', 'subscriptions', 'list', params] as const,
  statusList: (status: SubscriptionStatus, params: SubscriptionListParams) =>
    ['admin', 'subscriptions', 'status', status, params] as const,
  details: (id: string) => ['admin', 'subscriptions', 'details', id] as const,
  renewals: (params: RenewalListParams) => ['admin', 'subscriptions', 'renewals', params] as const,
  renewalHistory: (id: string) => ['admin', 'subscriptions', 'renewal-history', id] as const,
  history: (id: string) => ['admin', 'subscriptions', 'history', id] as const,
  globalHistory: (params: HistoryListParams) =>
    ['admin', 'subscriptions', 'global-history', params] as const,
  changes: (id: string) => ['admin', 'subscriptions', 'changes', id] as const,
  pendingChanges: (id: string) => ['admin', 'subscriptions', 'pending-changes', id] as const,
  globalChanges: (params: ChangeListParams) =>
    ['admin', 'subscriptions', 'global-changes', params] as const,
  cancellations: (params: CancellationListParams) =>
    ['admin', 'subscriptions', 'cancellations', params] as const,
  customerOptions: (businessId?: string) =>
    ['admin', 'subscriptions', 'customer-options', businessId ?? 'all'] as const,
};

function useInvalidateSubscriptions() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
    void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEYS.all });
    void queryClient.invalidateQueries({ queryKey: ADMIN_PLAN_QUERY_KEYS.all });
  };
}

export function useSubscriptionDashboardStats(enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.stats,
    queryFn: () => subscriptionService.getDashboardStats(),
    enabled,
    staleTime: 20 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useSubscriptions(params: SubscriptionListParams, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.list(params),
    queryFn: () => subscriptionService.listSubscriptions(params),
    enabled,
    staleTime: 20 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useSubscriptionsByStatus(
  status: SubscriptionStatus,
  params: SubscriptionListParams,
  enabled = true,
) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.statusList(status, params),
    queryFn: () => subscriptionService.listByStatus(status, params),
    enabled,
    staleTime: 20 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useSubscriptionDetails(id: string, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.details(id),
    queryFn: () => subscriptionService.getSubscriptionDetails(id),
    enabled: enabled && Boolean(id),
    staleTime: 15 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useRenewals(params: RenewalListParams, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.renewals(params),
    queryFn: () => subscriptionService.listRenewals(params),
    enabled,
    staleTime: 20 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useSubscriptionRenewalHistory(id: string, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.renewalHistory(id),
    queryFn: () => subscriptionService.getRenewalHistory(id),
    enabled: enabled && Boolean(id),
    staleTime: 20 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useGlobalSubscriptionHistory(params: HistoryListParams, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.globalHistory(params),
    queryFn: () => subscriptionService.listGlobalHistory(params),
    enabled,
    staleTime: 20 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useGlobalSubscriptionChanges(params: ChangeListParams, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.globalChanges(params),
    queryFn: () => subscriptionService.listGlobalChanges(params),
    enabled,
    staleTime: 20 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useSubscriptionCancellations(params: CancellationListParams, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.cancellations(params),
    queryFn: () => subscriptionService.listCancellations(params),
    enabled,
    staleTime: 20 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useCustomerOptions(businessId?: string, enabled = true) {
  return useQuery({
    queryKey: SUBSCRIPTION_QUERY_KEYS.customerOptions(businessId),
    queryFn: () => subscriptionService.listCustomerOptions(businessId),
    enabled,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useCreateSubscription() {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({
    mutationFn: (payload: CreateSubscriptionPayload) =>
      subscriptionService.createSubscription(payload),
    onSuccess: invalidate,
  });
}

export function useUpdateSubscription() {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateSubscriptionPayload }) =>
      subscriptionService.updateSubscription(id, payload),
    onSuccess: invalidate,
  });
}

export function useUpdateAutoRenew() {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({
    mutationFn: ({
      id,
      autoRenew,
      reason,
    }: {
      id: string;
      autoRenew: boolean;
      reason?: string;
    }) => subscriptionService.updateAutoRenew(id, autoRenew, reason),
    onSuccess: invalidate,
  });
}

export function useUpgradeSubscription() {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PlanChangePayload }) =>
      subscriptionService.upgradeSubscription(id, payload),
    onSuccess: invalidate,
  });
}

export function useDowngradeSubscription() {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PlanChangePayload }) =>
      subscriptionService.downgradeSubscription(id, payload),
    onSuccess: invalidate,
  });
}

export function useCancelSubscription() {
  const invalidate = useInvalidateSubscriptions();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CancelSubscriptionPayload }) =>
      subscriptionService.cancelSubscription(id, payload),
    onSuccess: invalidate,
  });
}

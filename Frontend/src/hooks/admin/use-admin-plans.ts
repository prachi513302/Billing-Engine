'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ADMIN_DASHBOARD_QUERY_KEYS } from '@/hooks/use-admin-dashboard';
import { PUBLIC_PLANS_QUERY_KEY } from '@/hooks/use-public-plans';
import { adminPlanApi } from '@/lib/admin/admin-plan-api';
import type {
  PlanListQueryParams,
  PlanPayload,
  PlanStatus,
} from '@/types/admin/admin-plan.types';

export const ADMIN_PLAN_QUERY_KEYS = {
  all: ['admin', 'plans'] as const,
  stats: ['admin', 'plans', 'stats'] as const,
  list: (params: PlanListQueryParams) => ['admin', 'plans', 'list', params] as const,
  details: (planId: string) => ['admin', 'plans', 'details', planId] as const,
  businesses: (planId: string) => ['admin', 'plans', 'businesses', planId] as const,
};

export function useAdminPlans(params: PlanListQueryParams, enabled = true) {
  return useQuery({
    queryKey: ADMIN_PLAN_QUERY_KEYS.list(params),
    queryFn: () => adminPlanApi.listPlans(params),
    enabled,
    staleTime: 30 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function usePlanDetails(planId: string, enabled = true) {
  return useQuery({
    queryKey: ADMIN_PLAN_QUERY_KEYS.details(planId),
    queryFn: () => adminPlanApi.getPlan(planId),
    enabled: enabled && Boolean(planId),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function usePlanSubscribers(planId: string, enabled = true) {
  return useQuery({
    queryKey: ADMIN_PLAN_QUERY_KEYS.businesses(planId),
    queryFn: () => adminPlanApi.getPlanBusinesses(planId),
    enabled: enabled && Boolean(planId),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useCreatePlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: PlanPayload) => adminPlanApi.createPlan(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_PLAN_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: PUBLIC_PLANS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useUpdatePlan(planId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Partial<PlanPayload>) => adminPlanApi.updatePlan(planId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(ADMIN_PLAN_QUERY_KEYS.details(planId), updated);
      void queryClient.invalidateQueries({ queryKey: ADMIN_PLAN_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: PUBLIC_PLANS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useUpdatePlanStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      planId,
      status,
      reason,
    }: {
      planId: string;
      status: PlanStatus;
      reason?: string;
    }) => adminPlanApi.updatePlanStatus(planId, status, reason),
    onSuccess: (updated) => {
      queryClient.setQueryData(ADMIN_PLAN_QUERY_KEYS.details(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: ADMIN_PLAN_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: PUBLIC_PLANS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEYS.all });
    },
  });
}

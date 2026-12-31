'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerPortalService } from '@/services/customer/portal.service';
import type {
  ChangeCustomerPasswordPayload,
  CustomerInvoicesQuery,
  CustomerPaymentsQuery,
  UpdateCustomerProfilePayload,
} from '@/types/customer/portal.types';

export const CUSTOMER_PORTAL_QUERY_KEYS = {
  all: ['customer', 'portal'] as const,
  dashboard: ['customer', 'portal', 'dashboard'] as const,
  payments: (query: CustomerPaymentsQuery) =>
    [
      'customer',
      'portal',
      'payments',
      query.page ?? 1,
      query.limit ?? 10,
      query.status ?? 'ALL',
      query.search ?? '',
    ] as const,
  subscriptions: ['customer', 'portal', 'subscriptions'] as const,
  invoices: (query: CustomerInvoicesQuery) =>
    [
      'customer',
      'portal',
      'invoices',
      query.page ?? 1,
      query.limit ?? 10,
      query.status ?? 'ALL',
      query.search ?? '',
    ] as const,
  settings: ['customer', 'portal', 'settings'] as const,
};

export function useCustomerDashboard(enabled = true) {
  return useQuery({
    queryKey: CUSTOMER_PORTAL_QUERY_KEYS.dashboard,
    queryFn: () => customerPortalService.getDashboard(),
    enabled,
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useCustomerPayments(query: CustomerPaymentsQuery, enabled = true) {
  return useQuery({
    queryKey: CUSTOMER_PORTAL_QUERY_KEYS.payments(query),
    queryFn: () => customerPortalService.listPayments(query),
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useCustomerSubscriptions(enabled = true) {
  return useQuery({
    queryKey: CUSTOMER_PORTAL_QUERY_KEYS.subscriptions,
    queryFn: () => customerPortalService.listSubscriptions(),
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useCustomerInvoices(query: CustomerInvoicesQuery, enabled = true) {
  return useQuery({
    queryKey: CUSTOMER_PORTAL_QUERY_KEYS.invoices(query),
    queryFn: () => customerPortalService.listInvoices(query),
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useCustomerSettings(enabled = true) {
  return useQuery({
    queryKey: CUSTOMER_PORTAL_QUERY_KEYS.settings,
    queryFn: () => customerPortalService.getSettings(),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useUpdateCustomerSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCustomerProfilePayload) =>
      customerPortalService.updateSettings(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(CUSTOMER_PORTAL_QUERY_KEYS.settings, updated);
    },
  });
}

export function useChangeCustomerPassword() {
  return useMutation({
    mutationFn: (payload: ChangeCustomerPasswordPayload) =>
      customerPortalService.changePassword(payload),
  });
}

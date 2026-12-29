'use client';

import { useQuery } from '@tanstack/react-query';
import { reportService } from '@/services/reportService';
import type { ReportFilterParams } from '@/types/report.types';

export const REPORT_QUERY_KEYS = {
  businesses: ['admin', 'reports', 'businesses'] as const,
  sales: (params: ReportFilterParams) => ['admin', 'reports', 'sales', params] as const,
  revenue: (params: ReportFilterParams) => ['admin', 'reports', 'revenue', params] as const,
  invoices: (params: ReportFilterParams) => ['admin', 'reports', 'invoices', params] as const,
  payments: (params: ReportFilterParams) => ['admin', 'reports', 'payments', params] as const,
  subscriptions: (params: ReportFilterParams) =>
    ['admin', 'reports', 'subscriptions', params] as const,
};

export function useReportBusinessOptions(enabled = true) {
  return useQuery({
    queryKey: REPORT_QUERY_KEYS.businesses,
    queryFn: () => reportService.listBusinessOptions(),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useSalesReport(params: ReportFilterParams, enabled = true) {
  return useQuery({
    queryKey: REPORT_QUERY_KEYS.sales(params),
    queryFn: () => reportService.getSalesReport(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useRevenueReport(params: ReportFilterParams, enabled = true) {
  return useQuery({
    queryKey: REPORT_QUERY_KEYS.revenue(params),
    queryFn: () => reportService.getRevenueReport(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useInvoiceReport(params: ReportFilterParams, enabled = true) {
  return useQuery({
    queryKey: REPORT_QUERY_KEYS.invoices(params),
    queryFn: () => reportService.getInvoiceReport(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function usePaymentReport(params: ReportFilterParams, enabled = true) {
  return useQuery({
    queryKey: REPORT_QUERY_KEYS.payments(params),
    queryFn: () => reportService.getPaymentReport(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

export function useSubscriptionReport(params: ReportFilterParams, enabled = true) {
  return useQuery({
    queryKey: REPORT_QUERY_KEYS.subscriptions(params),
    queryFn: () => reportService.getSubscriptionReport(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}

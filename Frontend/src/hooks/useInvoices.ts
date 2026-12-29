'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ADMIN_DASHBOARD_QUERY_KEYS } from '@/hooks/use-admin-dashboard';
import { SUBSCRIPTION_QUERY_KEYS } from '@/hooks/useSubscriptions';
import { invoiceService, type InvoiceBucket } from '@/services/invoice.service';
import type {
  CreateCreditNotePayload,
  CreateInvoicePayload,
  InvoiceListParams,
  InvoiceSettings,
  UpdateDraftInvoicePayload,
} from '@/types/invoice.types';

export const INVOICE_QUERY_KEYS = {
  all: ['admin', 'invoices'] as const,
  stats: ['admin', 'invoices', 'stats'] as const,
  revenue: (months: number) => ['admin', 'invoices', 'revenue', months] as const,
  recent: ['admin', 'invoices', 'recent'] as const,
  list: (params: InvoiceListParams) => ['admin', 'invoices', 'list', params] as const,
  bucket: (bucket: InvoiceBucket, params: InvoiceListParams) =>
    ['admin', 'invoices', 'bucket', bucket, params] as const,
  details: (id: string) => ['admin', 'invoices', 'details', id] as const,
  history: (params: Record<string, unknown>) => ['admin', 'invoices', 'history', params] as const,
  reminders: (params: Record<string, unknown>) => ['admin', 'invoices', 'reminders', params] as const,
  creditNotes: (params: Record<string, unknown>) =>
    ['admin', 'invoices', 'credit-notes', params] as const,
  settings: ['admin', 'invoices', 'settings'] as const,
  subOptions: (businessId?: string) =>
    ['admin', 'invoices', 'sub-options', businessId ?? 'all'] as const,
};

function useInvalidateInvoices() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all });
    void qc.invalidateQueries({ queryKey: ADMIN_DASHBOARD_QUERY_KEYS.all });
    void qc.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
  };
}

export function useInvoiceDashboardStats(enabled = true) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.stats,
    queryFn: () => invoiceService.getDashboardStats(),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useInvoiceRevenue(months = 12, enabled = true) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.revenue(months),
    queryFn: () => invoiceService.getDashboardRevenue(months),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useInvoiceDashboardRecent(enabled = true) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.recent,
    queryFn: () => invoiceService.getDashboardRecent(),
    enabled,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });
}

export function useInvoices(params: InvoiceListParams, enabled = true) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.list(params),
    queryFn: () => invoiceService.listInvoices(params),
    enabled,
    staleTime: 20_000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useInvoicesByBucket(
  bucket: InvoiceBucket,
  params: InvoiceListParams,
  enabled = true,
) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.bucket(bucket, params),
    queryFn: () => invoiceService.listByBucket(bucket, params),
    enabled,
    staleTime: 20_000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useInvoiceDetails(id: string, enabled = true) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.details(id),
    queryFn: () => invoiceService.getInvoice(id),
    enabled: enabled && Boolean(id),
    staleTime: 15_000,
    refetchOnWindowFocus: false,
  });
}

export function useInvoiceHistory(
  params: { page?: number; limit?: number; eventType?: string; search?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.history(params),
    queryFn: () => invoiceService.listGlobalHistory(params),
    enabled,
    staleTime: 20_000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useInvoiceReminders(
  params: { page?: number; limit?: number; search?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.reminders(params),
    queryFn: () => invoiceService.listReminders(params),
    enabled,
    staleTime: 20_000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useCreditNotes(
  params: { page?: number; limit?: number; status?: string; search?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.creditNotes(params),
    queryFn: () => invoiceService.listCreditNotes(params),
    enabled,
    staleTime: 20_000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useInvoiceSettings(enabled = true) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.settings,
    queryFn: () => invoiceService.getSettings(),
    enabled,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useInvoiceSubscriptionOptions(businessId?: string, enabled = true) {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.subOptions(businessId),
    queryFn: () => invoiceService.listSubscriptionOptions(businessId),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useCreateInvoice() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: (payload: CreateInvoicePayload) => invoiceService.createInvoice(payload),
    onSuccess: inv,
  });
}

export function useUpdateDraftInvoice() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDraftInvoicePayload }) =>
      invoiceService.updateDraftInvoice(id, payload),
    onSuccess: inv,
  });
}

export function useDeleteDraftInvoice() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: (id: string) => invoiceService.deleteDraftInvoice(id),
    onSuccess: inv,
  });
}

export function useIssueInvoice() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: (id: string) => invoiceService.issueInvoice(id),
    onSuccess: inv,
  });
}

export function useCancelInvoice() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      invoiceService.cancelInvoice(id, reason),
    onSuccess: inv,
  });
}

export function useSendInvoiceEmail() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: ({
      id,
      payload,
      isResend = false,
    }: {
      id: string;
      payload: { recipientEmail?: string; subject?: string; message?: string };
      isResend?: boolean;
    }) => invoiceService.sendEmail(id, payload, isResend),
    onSuccess: inv,
  });
}

export function useSendInvoiceReminder() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { recipientEmail?: string; subject?: string; message?: string };
    }) => invoiceService.sendReminder(id, payload),
    onSuccess: inv,
  });
}

export function useLinkInvoicePayment() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { paymentId: string; allocatedAmount?: number; paymentMethod?: string; notes?: string };
    }) => invoiceService.linkVerifiedPayment(id, payload),
    onSuccess: inv,
  });
}

export function useCreateCreditNote() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: (payload: CreateCreditNotePayload) => invoiceService.createCreditNote(payload),
    onSuccess: inv,
  });
}

export function useIssueCreditNote() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: (id: string) => invoiceService.issueCreditNote(id),
    onSuccess: inv,
  });
}

export function useUpdateInvoiceSettings() {
  const inv = useInvalidateInvoices();
  return useMutation({
    mutationFn: (payload: Partial<InvoiceSettings>) => invoiceService.updateSettings(payload),
    onSuccess: inv,
  });
}

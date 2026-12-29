import { apiFetchResponse, apiRequest } from '@/lib/api-client';
import type {
  CreateCreditNotePayload,
  CreateInvoicePayload,
  CreditNote,
  CreditNoteListResponse,
  InvoiceDashboardRecent,
  InvoiceDashboardStats,
  InvoiceDetailsResponse,
  InvoiceHistoryListResponse,
  InvoiceListParams,
  InvoiceListResponse,
  InvoiceReminderListResponse,
  InvoiceRevenuePoint,
  InvoiceSettings,
  SubscriptionOption,
  UpdateDraftInvoicePayload,
} from '@/types/invoice.types';

function buildQuery(params: InvoiceListParams = {}): string {
  const q = new URLSearchParams();
  if (params.page) q.set('page', String(params.page));
  if (params.limit) q.set('limit', String(params.limit));
  if (params.search?.trim()) q.set('search', params.search.trim());
  if (params.status && params.status !== 'ALL') q.set('status', params.status);
  if (params.paymentStatus && params.paymentStatus !== 'ALL') {
    q.set('paymentStatus', params.paymentStatus);
  }
  if (params.businessId) q.set('businessId', params.businessId);
  if (params.startDate) q.set('startDate', params.startDate);
  if (params.endDate) q.set('endDate', params.endDate);
  if (params.billingPeriodStart) q.set('billingPeriodStart', params.billingPeriodStart);
  if (params.billingPeriodEnd) q.set('billingPeriodEnd', params.billingPeriodEnd);
  if (params.minAmount) q.set('minAmount', params.minAmount);
  if (params.maxAmount) q.set('maxAmount', params.maxAmount);
  if (params.sortBy) q.set('sortBy', params.sortBy);
  if (params.sortOrder) q.set('sortOrder', params.sortOrder);
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export type InvoiceBucket =
  | 'drafts'
  | 'issued'
  | 'paid'
  | 'unpaid'
  | 'partially-paid'
  | 'overdue'
  | 'cancelled';

export const invoiceService = {
  async getDashboardStats(): Promise<InvoiceDashboardStats> {
    const res = await apiRequest<InvoiceDashboardStats>('/admin/invoices/dashboard/stats');
    return res.data;
  },

  async getDashboardRevenue(months = 12): Promise<InvoiceRevenuePoint[]> {
    const res = await apiRequest<{ revenue: InvoiceRevenuePoint[] }>(
      `/admin/invoices/dashboard/revenue?months=${months}`,
    );
    return res.data.revenue;
  },

  async getDashboardRecent(): Promise<InvoiceDashboardRecent> {
    const res = await apiRequest<InvoiceDashboardRecent>('/admin/invoices/dashboard/recent');
    return res.data;
  },

  async listInvoices(params: InvoiceListParams = {}): Promise<InvoiceListResponse> {
    const res = await apiRequest<InvoiceListResponse>(`/admin/invoices${buildQuery(params)}`);
    return res.data;
  },

  async listByBucket(
    bucket: InvoiceBucket,
    params: InvoiceListParams = {},
  ): Promise<InvoiceListResponse> {
    const res = await apiRequest<InvoiceListResponse>(
      `/admin/invoices/${bucket}${buildQuery({ ...params, status: 'ALL' })}`,
    );
    return res.data;
  },

  async getInvoice(id: string): Promise<InvoiceDetailsResponse> {
    const res = await apiRequest<InvoiceDetailsResponse>(
      `/admin/invoices/${encodeURIComponent(id)}`,
    );
    return res.data;
  },

  async createInvoice(payload: CreateInvoicePayload): Promise<InvoiceDetailsResponse> {
    const res = await apiRequest<InvoiceDetailsResponse>('/admin/invoices', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateDraftInvoice(
    id: string,
    payload: UpdateDraftInvoicePayload,
  ): Promise<InvoiceDetailsResponse> {
    const res = await apiRequest<InvoiceDetailsResponse>(
      `/admin/invoices/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: payload },
    );
    return res.data;
  },

  async deleteDraftInvoice(id: string): Promise<void> {
    await apiRequest(`/admin/invoices/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async issueInvoice(id: string): Promise<InvoiceDetailsResponse> {
    const res = await apiRequest<InvoiceDetailsResponse>(
      `/admin/invoices/${encodeURIComponent(id)}/issue`,
      { method: 'POST' },
    );
    return res.data;
  },

  async cancelInvoice(id: string, reason: string): Promise<InvoiceDetailsResponse> {
    const res = await apiRequest<InvoiceDetailsResponse>(
      `/admin/invoices/${encodeURIComponent(id)}/cancel`,
      { method: 'POST', body: { reason } },
    );
    return res.data;
  },

  async generatePdf(id: string): Promise<{ pdfUrl: string; filename: string; sizeBytes: number }> {
    const res = await apiRequest<{ pdfUrl: string; filename: string; sizeBytes: number }>(
      `/admin/invoices/${encodeURIComponent(id)}/generate-pdf`,
      { method: 'POST' },
    );
    return res.data;
  },

  async fetchPdfBlob(id: string): Promise<{ blob: Blob; filename: string }> {
    const response = await apiFetchResponse(`/admin/invoices/${encodeURIComponent(id)}/pdf`, {
      method: 'GET',
    });
    if (!response.ok) {
      throw new Error('Failed to download invoice PDF.');
    }
    const disposition = response.headers.get('content-disposition') ?? '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] ?? `invoice-${id.slice(0, 8)}.pdf`;
    const blob = await response.blob();
    return { blob, filename };
  },

  async downloadPdf(id: string): Promise<string> {
    const { blob, filename } = await this.fetchPdfBlob(id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return filename;
  },

  async sendEmail(
    id: string,
    payload: { recipientEmail?: string; subject?: string; message?: string },
    isResend = false,
  ): Promise<{ recipientEmail: string; deliveryStatus: string; delivered: boolean }> {
    const res = await apiRequest<{
      recipientEmail: string;
      deliveryStatus: string;
      delivered: boolean;
    }>(`/admin/invoices/${encodeURIComponent(id)}/${isResend ? 'resend-email' : 'send-email'}`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async sendReminder(
    id: string,
    payload: { recipientEmail?: string; subject?: string; message?: string },
  ): Promise<void> {
    await apiRequest(`/admin/invoices/${encodeURIComponent(id)}/send-reminder`, {
      method: 'POST',
      body: payload,
    });
  },

  async linkVerifiedPayment(
    id: string,
    payload: { paymentId: string; allocatedAmount?: number; paymentMethod?: string; notes?: string },
  ): Promise<InvoiceDetailsResponse> {
    const res = await apiRequest<InvoiceDetailsResponse>(
      `/admin/invoices/${encodeURIComponent(id)}/payments`,
      { method: 'POST', body: payload },
    );
    return res.data;
  },

  async listGlobalHistory(params: {
    page?: number;
    limit?: number;
    eventType?: string;
    search?: string;
  }): Promise<InvoiceHistoryListResponse> {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    if (params.eventType && params.eventType !== 'ALL') q.set('eventType', params.eventType);
    if (params.search?.trim()) q.set('search', params.search.trim());
    const qs = q.toString();
    const res = await apiRequest<InvoiceHistoryListResponse>(
      `/admin/invoices/history${qs ? `?${qs}` : ''}`,
    );
    return res.data;
  },

  async listReminders(params: { page?: number; limit?: number; search?: string }): Promise<InvoiceReminderListResponse> {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    if (params.search?.trim()) q.set('search', params.search.trim());
    const qs = q.toString();
    const res = await apiRequest<InvoiceReminderListResponse>(
      `/admin/invoices/reminders${qs ? `?${qs}` : ''}`,
    );
    return res.data;
  },

  async listCreditNotes(params: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<CreditNoteListResponse> {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    if (params.status && params.status !== 'ALL') q.set('status', params.status);
    if (params.search?.trim()) q.set('search', params.search.trim());
    const qs = q.toString();
    const res = await apiRequest<CreditNoteListResponse>(
      `/admin/credit-notes${qs ? `?${qs}` : ''}`,
    );
    return res.data;
  },

  async createCreditNote(payload: CreateCreditNotePayload): Promise<CreditNote> {
    const res = await apiRequest<{ creditNote: CreditNote }>('/admin/credit-notes', {
      method: 'POST',
      body: payload,
    });
    return res.data.creditNote;
  },

  async issueCreditNote(id: string): Promise<CreditNote> {
    const res = await apiRequest<{ creditNote: CreditNote }>(
      `/admin/credit-notes/${encodeURIComponent(id)}/issue`,
      { method: 'POST' },
    );
    return res.data.creditNote;
  },

  async getSettings(): Promise<InvoiceSettings> {
    const res = await apiRequest<{ settings: InvoiceSettings }>('/admin/invoices/settings');
    return res.data.settings;
  },

  async updateSettings(payload: Partial<InvoiceSettings>): Promise<InvoiceSettings> {
    const res = await apiRequest<{ settings: InvoiceSettings }>('/admin/invoices/settings', {
      method: 'PATCH',
      body: payload,
    });
    return res.data.settings;
  },

  async listSubscriptionOptions(businessId?: string): Promise<SubscriptionOption[]> {
    const qs = businessId ? `?businessId=${encodeURIComponent(businessId)}` : '';
    const res = await apiRequest<{ subscriptions: SubscriptionOption[] }>(
      `/admin/invoices/options/subscriptions${qs}`,
    );
    return res.data.subscriptions;
  },
};

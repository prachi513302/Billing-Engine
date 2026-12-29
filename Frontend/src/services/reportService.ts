import { ApiClientError, apiFetchResponse, apiRequest } from '@/lib/api-client';
import type {
  BusinessOption,
  ExportFormat,
  InvoiceReportResponse,
  PaymentReportResponse,
  ReportFilterParams,
  ReportType,
  RevenueReportResponse,
  SalesReportResponse,
  SubscriptionReportResponse,
} from '@/types/report.types';

function buildQueryString(params: ReportFilterParams = {}, format?: ExportFormat): string {
  const query = new URLSearchParams();
  if (params.startDate) query.set('startDate', params.startDate);
  if (params.endDate) query.set('endDate', params.endDate);
  if (params.businessId && params.businessId !== 'ALL') {
    query.set('businessId', params.businessId);
  }
  if (params.status && params.status !== 'ALL') query.set('status', params.status);
  if (params.paymentMethod && params.paymentMethod !== 'ALL') {
    query.set('paymentMethod', params.paymentMethod);
  }
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);
  if (params.subscriptionScope && params.subscriptionScope !== 'all') {
    query.set('subscriptionScope', params.subscriptionScope);
  }
  if (format) query.set('format', format);

  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

function parseFilename(contentDisposition: string | null, fallback: string): string {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match?.[1] ?? fallback;
}

export const reportService = {
  async listBusinessOptions(): Promise<BusinessOption[]> {
    const res = await apiRequest<{ businesses: BusinessOption[] }>(
      '/admin/reports/options/businesses',
      { method: 'GET' },
    );
    return res.data.businesses;
  },

  async getSalesReport(params: ReportFilterParams = {}): Promise<SalesReportResponse> {
    const res = await apiRequest<SalesReportResponse>(
      `/admin/reports/sales${buildQueryString(params)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getRevenueReport(params: ReportFilterParams = {}): Promise<RevenueReportResponse> {
    const res = await apiRequest<RevenueReportResponse>(
      `/admin/reports/revenue${buildQueryString(params)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getInvoiceReport(params: ReportFilterParams = {}): Promise<InvoiceReportResponse> {
    const res = await apiRequest<InvoiceReportResponse>(
      `/admin/reports/invoices${buildQueryString(params)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getPaymentReport(params: ReportFilterParams = {}): Promise<PaymentReportResponse> {
    const res = await apiRequest<PaymentReportResponse>(
      `/admin/reports/payments${buildQueryString(params)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getSubscriptionReport(
    params: ReportFilterParams = {},
  ): Promise<SubscriptionReportResponse> {
    const res = await apiRequest<SubscriptionReportResponse>(
      `/admin/reports/subscriptions${buildQueryString(params)}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async exportReport(
    reportType: ReportType,
    format: ExportFormat,
    params: ReportFilterParams = {},
  ): Promise<void> {
    const qs = buildQueryString(params, format);
    const response = await apiFetchResponse(`/admin/reports/${reportType}/export${qs}`, {
      method: 'GET',
    });

    if (!response.ok) {
      let message = 'Failed to export report. Please try again.';
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        const json = (await response.json()) as { message?: string };
        if (json.message) message = json.message;
      }
      throw new ApiClientError(response.status, message, 'EXPORT_ERROR');
    }

    const blob = await response.blob();
    const ext = format === 'excel' ? 'xlsx' : format;
    const fallbackName = `billsphere-${reportType}-report.${ext}`;
    const filename = parseFilename(response.headers.get('content-disposition'), fallbackName);

    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(objectUrl);
  },
};

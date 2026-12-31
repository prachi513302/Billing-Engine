import { apiRequest } from '@/lib/api-client';
import type {
  ChangeCustomerPasswordPayload,
  CustomerDashboardResponse,
  CustomerInvoiceItem,
  CustomerInvoicesQuery,
  CustomerPaymentItem,
  CustomerPaymentsQuery,
  CustomerProfileSettings,
  CustomerSubscriptionItem,
  PaginatedCustomerResponse,
  UpdateCustomerProfilePayload,
} from '@/types/customer/portal.types';

function toQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const customerPortalService = {
  async getDashboard(): Promise<CustomerDashboardResponse> {
    const res = await apiRequest<CustomerDashboardResponse>('/customer/dashboard');
    return res.data;
  },

  async listPayments(
    query: CustomerPaymentsQuery = {},
  ): Promise<PaginatedCustomerResponse<CustomerPaymentItem>> {
    const qs = toQueryString({
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      status: query.status ?? 'ALL',
      search: query.search?.trim() || undefined,
    });
    const res = await apiRequest<PaginatedCustomerResponse<CustomerPaymentItem>>(
      `/customer/payments${qs}`,
    );
    return res.data;
  },

  async listSubscriptions(): Promise<CustomerSubscriptionItem[]> {
    const res = await apiRequest<{ items: CustomerSubscriptionItem[] }>(
      '/customer/subscriptions',
    );
    return res.data.items;
  },

  async listInvoices(
    query: CustomerInvoicesQuery = {},
  ): Promise<PaginatedCustomerResponse<CustomerInvoiceItem>> {
    const qs = toQueryString({
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      status: query.status ?? 'ALL',
      search: query.search?.trim() || undefined,
    });
    const res = await apiRequest<PaginatedCustomerResponse<CustomerInvoiceItem>>(
      `/customer/invoices${qs}`,
    );
    return res.data;
  },

  async getSettings(): Promise<CustomerProfileSettings> {
    const res = await apiRequest<CustomerProfileSettings>('/customer/settings');
    return res.data;
  },

  async updateSettings(payload: UpdateCustomerProfilePayload): Promise<CustomerProfileSettings> {
    const res = await apiRequest<CustomerProfileSettings>('/customer/settings', {
      method: 'PATCH',
      body: payload,
    });
    return res.data;
  },

  async changePassword(payload: ChangeCustomerPasswordPayload): Promise<string> {
    const res = await apiRequest<{ changed: boolean }>('/customer/settings/change-password', {
      method: 'PATCH',
      body: payload,
    });
    return res.message;
  },
};

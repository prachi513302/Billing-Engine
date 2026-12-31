import { apiRequest } from '@/lib/api-client';
import type {
  BillingCycleValue,
  CheckoutOrder,
  CustomerPurchaseList,
  PaymentProof,
  Purchase,
  RouteSetup,
  SubscriptionOrder,
  SubscriptionPayment,
} from '@/types/checkout.types';

const store = (slug: string, path: string) => `/store/${encodeURIComponent(slug)}/checkout${path}`;
const routeAccount = (businessId: string, path = '') => `/admin/route-accounts/${businessId}${path}`;

/** Business -> Admin. */
export const subscriptionCheckoutService = {
  async createOrder(planId: string, billingCycle: BillingCycleValue): Promise<SubscriptionOrder> {
    const body = { planId, billingCycle };
    return (await apiRequest<SubscriptionOrder>('/business/checkout/orders', { method: 'POST', body })).data;
  },
  async verify(body: PaymentProof): Promise<SubscriptionPayment> {
    return (await apiRequest<SubscriptionPayment>('/business/checkout/verify', { method: 'POST', body })).data;
  },
  async status(orderId: string): Promise<SubscriptionPayment> {
    return (await apiRequest<SubscriptionPayment>(`/business/checkout/orders/${orderId}`)).data;
  },
};

/** Customer -> Business. */
export const purchaseCheckoutService = {
  async availability(slug: string): Promise<{ available: boolean; message: string | null }> {
    return (
      await apiRequest<{ available: boolean; message: string | null }>(store(slug, '/availability'), {
        skipAuth: true,
      })
    ).data;
  },
  async createOrder(slug: string, offeringId: string): Promise<CheckoutOrder> {
    const options = { method: 'POST', body: { offeringId } };
    return (await apiRequest<CheckoutOrder>(store(slug, '/orders'), options)).data;
  },
  async verify(slug: string, body: PaymentProof): Promise<Purchase> {
    return (await apiRequest<Purchase>(store(slug, '/verify'), { method: 'POST', body })).data;
  },
  async status(slug: string, orderId: string): Promise<Purchase> {
    return (await apiRequest<Purchase>(store(slug, `/orders/${orderId}`))).data;
  },
  async history(slug: string): Promise<Purchase[]> {
    return (await apiRequest<Purchase[]>(store(slug, '/purchases'))).data;
  },
};

export const businessCustomersService = {
  async list(page: number): Promise<CustomerPurchaseList> {
    return (await apiRequest<CustomerPurchaseList>(`/business/customers?page=${page}`)).data;
  },
};

export const routeAccountService = {
  async get(businessId: string): Promise<RouteSetup> {
    return (await apiRequest<RouteSetup>(routeAccount(businessId))).data;
  },
  async setLinkedAccount(businessId: string, linkedAccountId: string | null): Promise<RouteSetup> {
    const options = { method: 'PUT', body: { linkedAccountId } };
    return (await apiRequest<RouteSetup>(routeAccount(businessId, '/linked-account'), options)).data;
  },
  async setEnabled(businessId: string, enabled: boolean): Promise<RouteSetup> {
    const options = { method: 'PATCH', body: { enabled } };
    return (await apiRequest<RouteSetup>(routeAccount(businessId, '/enabled'), options)).data;
  },
};

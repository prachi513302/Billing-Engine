'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { openRazorpayCheckout } from '@/lib/razorpay-checkout';
import {
  businessCustomersService,
  purchaseCheckoutService,
  routeAccountService,
  subscriptionCheckoutService,
} from '@/services/checkout.service';
import type { BillingCycleValue, CheckoutOrder, PaymentProof, PaymentStatus } from '@/types/checkout.types';

export interface PaymentOutcome {
  state: 'SUCCESS' | 'PENDING' | 'FAILED' | 'CANCELLED';
  message: string;
}

/** Opens the popup, then lets the backend decide what actually happened. */
export async function runPayment(
  order: CheckoutOrder,
  verify: (proof: PaymentProof) => Promise<PaymentStatus>,
  check: () => Promise<PaymentStatus>,
): Promise<PaymentOutcome> {
  const result = await openRazorpayCheckout(order);

  if (result.paid) {
    let status: PaymentStatus;
    try {
      status = await verify(result.proof);
    } catch (error) {
      status = await check().catch(() => 'PENDING' as const);
      if (status !== 'SUCCESS') throw error;
    }
    return status === 'SUCCESS'
      ? { state: 'SUCCESS', message: 'Payment successful.' }
      : { state: 'PENDING', message: 'Payment received. Confirmation is still pending.' };
  }

  const status = await check().catch(() => null);
  if (status === 'SUCCESS') return { state: 'SUCCESS', message: 'Payment successful.' };
  return result.failure
    ? { state: 'FAILED', message: result.failure }
    : { state: 'CANCELLED', message: 'Payment was not completed. You have not been charged by us.' };
}

export function useSubscriptionCheckout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { planId: string; billingCycle: BillingCycleValue }): Promise<PaymentOutcome> => {
      const order = await subscriptionCheckoutService.createOrder(input.planId, input.billingCycle);
      if (order.activated) {
        return { state: 'SUCCESS', message: 'Your plan is active.' };
      }
      return runPayment(
        order,
        async (proof) => (await subscriptionCheckoutService.verify(proof)).status,
        async () => (await subscriptionCheckoutService.status(order.orderId)).status,
      );
    },
    onSettled: () =>
      Promise.all(
        [['business'], ['plan-change']].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
  });
}

const purchaseKey = (slug: string) => ['storefront', slug, 'purchases'] as const;

export function usePurchaseCheckout(slug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (offeringId: string): Promise<PaymentOutcome> => {
      const order = await purchaseCheckoutService.createOrder(slug, offeringId);
      return runPayment(
        order,
        async (proof) => (await purchaseCheckoutService.verify(slug, proof)).paymentStatus,
        async () => (await purchaseCheckoutService.status(slug, order.orderId)).paymentStatus,
      );
    },
    onSettled: () =>
      Promise.all(
        [purchaseKey(slug), ['customer'], ['plan-change']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function useCheckoutAvailability(slug: string) {
  return useQuery({
    queryKey: ['storefront', slug, 'checkout-availability'],
    queryFn: () => purchaseCheckoutService.availability(slug),
    retry: false,
  });
}

export function useMyPurchases(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: purchaseKey(slug),
    queryFn: () => purchaseCheckoutService.history(slug),
    enabled,
  });
}

export function useBusinessCustomers(page: number) {
  return useQuery({
    queryKey: ['business', 'customers', page],
    queryFn: () => businessCustomersService.list(page),
    placeholderData: keepPreviousData,
    refetchInterval: 30 * 1000,
  });
}

export function useRouteSetup(businessId: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const queryKey = ['admin', 'route-account', businessId];
  const options = {
    onSuccess: (data: Awaited<ReturnType<typeof routeAccountService.get>>) =>
      queryClient.setQueryData(queryKey, data),
  };

  return {
    query: useQuery({ queryKey, queryFn: () => routeAccountService.get(businessId), enabled }),
    saveAccount: useMutation({
      mutationFn: (id: string | null) => routeAccountService.setLinkedAccount(businessId, id),
      ...options,
    }),
    setEnabled: useMutation({
      mutationFn: (value: boolean) => routeAccountService.setEnabled(businessId, value),
      ...options,
    }),
  };
}

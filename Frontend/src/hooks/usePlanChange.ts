'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { runPayment, type PaymentOutcome } from '@/hooks/useCheckout';
import { planChangeService, type PaymentCheck, type PlanOwner } from '@/services/plan-change.service';
import type { PlanOption } from '@/types/plan-change.types';

export interface PlanChangeOutcome {
  tone: 'success' | 'warning' | 'error' | 'info';
  message: string;
}

const TONES: Record<PaymentOutcome['state'], PlanChangeOutcome['tone']> = {
  SUCCESS: 'success',
  PENDING: 'warning',
  FAILED: 'error',
  CANCELLED: 'info',
};

/** Under ['customer'], so purchases and plan changes refresh it. */
export function useCompanyPlans() {
  return useQuery({ queryKey: ['customer', 'plans'], queryFn: () => planChangeService.companies() });
}

export function usePlanChange(owner: PlanOwner) {
  const queryClient = useQueryClient();
  const scope = owner.kind === 'business' ? 'business' : owner.purchaseId;
  const key = ['plan-change', scope] as const;
  const refresh = () =>
    Promise.all(
      [key, ['business'], ['customer']].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );

  const overview = useQuery({
    queryKey: key,
    queryFn: () => planChangeService.overview(owner),
    retry: false,
  });

  const quote = useMutation({
    mutationFn: (option: PlanOption) => planChangeService.quote(owner, option),
  });

  const start = useMutation({
    mutationFn: async (option: PlanOption): Promise<PlanChangeOutcome> => {
      const result = await planChangeService.start(owner, option);
      if (result.state === 'APPLIED') return { tone: 'success', message: `You are now on ${option.name}.` };
      if (result.state === 'SCHEDULED') {
        return { tone: 'success', message: `${option.name} is scheduled for your renewal date.` };
      }

      let review = false;
      const track = (check: PaymentCheck) => {
        review = check.changeStatus === 'NEEDS_RECONCILIATION';
        return check.status;
      };
      const payment = await runPayment(
        result.checkout,
        async (proof) => track(await planChangeService.verify(owner, proof)),
        async () => track(await planChangeService.status(owner, result.checkout.orderId)),
      );
      return review
        ? { tone: 'warning', message: 'Payment received, under review. Our team will contact you.' }
        : { tone: TONES[payment.state], message: payment.message };
    },
    onSettled: refresh,
  });

  const cancel = useMutation({
    mutationFn: () => planChangeService.cancel(owner),
    onSettled: refresh,
  });

  return { overview, quote, start, cancel };
}

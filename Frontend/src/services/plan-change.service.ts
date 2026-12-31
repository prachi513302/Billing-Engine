import { apiRequest } from '@/lib/api-client';
import { purchaseCheckoutService, subscriptionCheckoutService } from '@/services/checkout.service';
import type { PaymentProof, PaymentStatus } from '@/types/checkout.types';
import type {
  CompanyPlans,
  PlanOption,
  PlanOverview,
  PlanQuote,
  PlanStartResult,
  Reconciliation,
} from '@/types/plan-change.types';

/** Whose plan is being changed: the business's own, or a customer's purchase. */
export type PlanOwner = { kind: 'business' } | { kind: 'customer'; purchaseId: string; slug: string };

export interface PaymentCheck {
  status: PaymentStatus;
  changeStatus?: string | null;
}

const base = (owner: PlanOwner) =>
  owner.kind === 'business'
    ? '/business/checkout/subscription/plan-change'
    : `/customer/subscriptions/${owner.purchaseId}/plan-change`;

const target = (owner: PlanOwner, option: Pick<PlanOption, 'id' | 'billingCycle'>) =>
  owner.kind === 'business'
    ? { planId: option.id, billingCycle: option.billingCycle }
    : { offeringId: option.id };

export const planChangeService = {
  async companies(): Promise<CompanyPlans[]> {
    return (await apiRequest<CompanyPlans[]>('/customer/plans')).data;
  },
  async overview(owner: PlanOwner): Promise<PlanOverview> {
    return (await apiRequest<PlanOverview>(base(owner))).data;
  },
  async quote(owner: PlanOwner, option: PlanOption): Promise<PlanQuote> {
    const options = { method: 'POST', body: target(owner, option) };
    return (await apiRequest<PlanQuote>(`${base(owner)}/quote`, options)).data;
  },
  async start(owner: PlanOwner, option: PlanOption): Promise<PlanStartResult> {
    const options = { method: 'POST', body: target(owner, option) };
    return (await apiRequest<PlanStartResult>(base(owner), options)).data;
  },
  async cancel(owner: PlanOwner): Promise<void> {
    await apiRequest(base(owner), { method: 'DELETE' });
  },

  async verify(owner: PlanOwner, proof: PaymentProof): Promise<PaymentCheck> {
    if (owner.kind === 'business') return subscriptionCheckoutService.verify(proof);
    const purchase = await purchaseCheckoutService.verify(owner.slug, proof);
    return { status: purchase.paymentStatus, changeStatus: purchase.changeStatus };
  },
  async status(owner: PlanOwner, orderId: string): Promise<PaymentCheck> {
    if (owner.kind === 'business') return subscriptionCheckoutService.status(orderId);
    const purchase = await purchaseCheckoutService.status(owner.slug, orderId);
    return { status: purchase.paymentStatus, changeStatus: purchase.changeStatus };
  },
};

export const reconciliationService = {
  async list(): Promise<Reconciliation[]> {
    return (await apiRequest<Reconciliation[]>('/admin/subscriptions/reconciliations')).data;
  },
  async resolve(item: Reconciliation, note: string, refundReference: string): Promise<void> {
    await apiRequest(`/admin/subscriptions/reconciliations/${item.id}/resolve`, {
      method: 'POST',
      body: { type: item.type, note, refundReference: refundReference || undefined },
    });
  },
};

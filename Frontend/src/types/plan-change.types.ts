import type { BillingCycleValue, CheckoutOrder } from '@/types/checkout.types';

export type PlanChangeType = 'UPGRADE' | 'DOWNGRADE' | 'SWITCH';
export type PlanChangeTiming = 'NOW' | 'RENEWAL';

export interface PlanOption {
  id: string;
  billingCycle: BillingCycleValue | null;
  name: string;
  description: string;
  price: number;
  periodMonths: number;
  features: string[];
  maxUsers?: number | null;
  maxClients?: number | null;
  isCurrent: boolean;
  /** Business only: buying this again renews at the agreed price. */
  renewal?: boolean;
  changeType: PlanChangeType | null;
  timing: PlanChangeTiming | null;
}

export interface PlanChange {
  id: string;
  targetId: string;
  billingCycle: BillingCycleValue | null;
  planName: string;
  changeType: PlanChangeType;
  timing: PlanChangeTiming | null;
  status: string;
  price: number;
  charge: number;
  effectiveDate: string | null;
  createdAt: string | null;
  reviewReason: string | null;
}

export interface PlanOverview {
  /** BUY: there is no paid running plan, so any plan is bought at full price. */
  purchaseMode: 'BUY' | 'CHANGE';
  current: {
    name: string;
    price: number;
    periodMonths: number;
    periodEnd: string | null;
    status: string;
    features: string[];
    purchasedAt: string | null;
    startedAt: string | null;
    trialEndsAt: string | null;
    category: string | null;
  } | null;
  options: PlanOption[];
  pending: PlanChange | null;
  history: PlanChange[];
  canChange: boolean;
  blockedReason: string | null;
  usage: { users: number; maxUsers: number | null; customers: number; maxClients: number | null } | null;
}

export interface CompanyPlan {
  id: string;
  name: string;
  description: string;
  category: string | null;
  price: number;
  periodMonths: number;
  features: string[];
}

export interface CompanyPlans {
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  available: boolean;
  message: string | null;
  currentPurchaseIds: string[];
  subscriptions: Array<{
    purchaseId: string;
    planName: string;
    category: string | null;
    price: number;
    periodMonths: number;
    renewsAt: string | null;
  }>;
  otherPlans: CompanyPlan[];
}

export interface PlanQuote {
  planName: string;
  changeType: PlanChangeType;
  timing: PlanChangeTiming;
  currentPrice: number;
  newPrice: number;
  credit: number;
  charge: number;
  effectiveDate: string;
  newPeriodEnd: string;
}

export type PlanStartResult =
  | { state: 'APPLIED' }
  | { state: 'SCHEDULED'; effectiveDate: string }
  | { state: 'PAYMENT'; checkout: CheckoutOrder };

export interface Reconciliation {
  id: string;
  type: 'BUSINESS' | 'CUSTOMER';
  status: 'NEEDS_RECONCILIATION' | 'RESOLVED';
  businessName: string;
  payer: string;
  planName: string;
  amount: number;
  orderId: string;
  paymentId: string;
  reason: string;
  note: string | null;
  refundReference: string | null;
  updatedAt: string | null;
}

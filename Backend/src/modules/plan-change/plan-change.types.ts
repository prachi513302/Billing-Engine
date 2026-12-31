/** One response shape for both portals, so the frontend shares its screens. */
import type { QueryResultRow } from 'pg';
import { toNullableIso } from '../subscription/subscription.utils';
import type { ChangeQuote, ChangeTiming, ChangeType } from './proration';

export const rupees = (paise: unknown): number => Number(paise ?? 0) / 100;

export interface PlanOption {
  id: string;
  billingCycle: 'MONTHLY' | 'YEARLY' | null;
  name: string;
  description: string;
  price: number;
  periodMonths: number;
  features: string[];
  /** BillSphere plans only: what the plan allows. Null is unlimited. */
  maxUsers?: number | null;
  maxClients?: number | null;
  isCurrent: boolean;
  /** Buying this again renews the current subscription at the agreed price. */
  renewal?: boolean;
  changeType: ChangeType | null;
  timing: ChangeTiming | null;
}

export interface PlanChangeView {
  id: string;
  targetId: string;
  billingCycle: string | null;
  planName: string;
  changeType: string;
  timing: string | null;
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
    /** ACTIVE, TRIAL, PENDING, EXPIRED or CANCELLED. */
    status: string;
    features: string[];
    purchasedAt: string | null;
    startedAt: string | null;
    trialEndsAt: string | null;
    category: string | null;
  } | null;
  options: PlanOption[];
  pending: PlanChangeView | null;
  history: PlanChangeView[];
  canChange: boolean;
  blockedReason: string | null;
  usage: { users: number; maxUsers: number | null; customers: number; maxClients: number | null } | null;
}

/** A business the customer is associated with, and what it offers them. */
export interface CompanyPlans {
  businessId: string;
  businessName: string;
  businessSlug: string | null;
  /** False when the company cannot take a new purchase right now. */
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
  /** Plans in categories the customer holds no subscription in. */
  otherPlans: Array<{
    id: string;
    name: string;
    description: string;
    category: string | null;
    price: number;
    periodMonths: number;
    features: string[];
  }>;
}

export function quoteView(
  planName: string,
  currentPaise: number,
  newPaise: number,
  quote: ChangeQuote,
) {
  return {
    planName,
    changeType: quote.changeType,
    timing: quote.timing,
    currentPrice: rupees(currentPaise),
    newPrice: rupees(newPaise),
    credit: rupees(quote.creditPaise),
    charge: rupees(quote.chargePaise),
    effectiveDate: quote.effectiveDate.toISOString(),
    newPeriodEnd: quote.newPeriodEnd.toISOString(),
  };
}

export function changeView(row: QueryResultRow, fields: Partial<PlanChangeView>): PlanChangeView {
  return {
    id: String(row.id),
    targetId: '',
    billingCycle: null,
    planName: '',
    changeType: String(row.change_type),
    timing: (row.timing as string | null) ?? null,
    status: String(row.status),
    price: 0,
    charge: rupees(row.charge_paise),
    effectiveDate: toNullableIso(row.effective_date),
    createdAt: toNullableIso(row.created_at),
    reviewReason: (row.review_reason as string | null) ?? null,
    ...fields,
  };
}

export type StartResult =
  | { state: 'APPLIED' }
  | { state: 'SCHEDULED'; effectiveDate: string }
  | {
      state: 'PAYMENT';
      checkout: {
        keyId: string;
        orderId: string;
        amount: number;
        currency: string;
        description: string;
        businessName?: string;
        prefill: { name: string; email: string; contact?: string };
        timeoutSeconds: number;
      };
    };

export type ApplyOutcome = 'APPLIED' | 'REVIEW' | 'DUPLICATE';

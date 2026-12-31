export type BillingCycleValue = 'MONTHLY' | 'YEARLY';

/** What the backend returns to open Razorpay. Only the public key ID is included. */
export interface CheckoutOrder {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  description: string;
  businessName?: string;
  prefill: { name?: string; email?: string; contact?: string };
  /** The payment window closes when the quoted price expires. */
  timeoutSeconds?: number;
}

export type SubscriptionOrder =
  | ({ activated: false } & CheckoutOrder)
  | { activated: true; reason: 'FREE' | 'PAID' };

export interface PaymentProof {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED';
export type SettlementStatus = 'NOT_STARTED' | 'PENDING' | 'TRANSFERRED' | 'FAILED';

export interface SubscriptionPayment {
  orderId: string;
  status: PaymentStatus;
  subscriptionActive: boolean;
  /** Set when the payment was for a plan change. */
  changeStatus?: string | null;
  amount: number;
  planName: string;
}

export interface Purchase {
  id: string;
  orderId: string;
  offeringId: string;
  offeringName: string;
  offeringType: string;
  amount: number;
  currency: string;
  billingPeriod: string;
  accessEndsAt: string | null;
  paymentStatus: PaymentStatus;
  settlementStatus: SettlementStatus;
  changeStatus?: string | null;
  /** Paid without Route, so there is nothing to settle. */
  direct: boolean;
  paidAt: string | null;
  createdAt: string | null;
}

export interface CustomerPurchase extends Purchase {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export interface CustomerPurchaseList {
  total: number;
  page: number;
  limit: number;
  items: CustomerPurchase[];
}

export interface RouteSetup {
  platformRouteEnabled: boolean;
  linkedAccountId: string | null;
  accountStatus: string | null;
  routeEnabled: boolean;
  eligible: boolean;
  reason: string | null;
  transfers: Array<Purchase & { transferId: string | null; failureReason: string | null }>;
}

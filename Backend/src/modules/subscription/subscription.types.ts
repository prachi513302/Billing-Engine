export type SubscriptionStatus = 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';
export type BillingCycle = 'MONTHLY' | 'YEARLY';
export type SubscriptionChangeType = 'UPGRADE' | 'DOWNGRADE' | 'SWITCH';
export type SubscriptionChangeMode = 'IMMEDIATE' | 'NEXT_BILLING_CYCLE';
export type SubscriptionChangeStatus =
  | 'PENDING'
  | 'AWAITING_PAYMENT'
  | 'APPLIED'
  | 'CANCELLED'
  | 'NEEDS_RECONCILIATION'
  | 'RESOLVED';
export type CancellationType = 'IMMEDIATE' | 'END_OF_PERIOD';
export type CancellationStatus = 'REQUESTED' | 'SCHEDULED' | 'COMPLETED' | 'WITHDRAWN';
export type RenewalRange = '7d' | '15d' | '30d' | 'custom';
export type RenewalStatus =
  | 'DUE_TODAY'
  | 'DUE_SOON'
  | 'UPCOMING'
  | 'OVERDUE'
  | 'AUTO_RENEW_OFF'
  | 'SCHEDULED_CANCELLATION';

export type SubscriptionHistoryEventType =
  | 'CREATED'
  | 'ACTIVATED'
  | 'RENEWED'
  | 'UPGRADED'
  | 'DOWNGRADED'
  | 'CANCELLED'
  | 'CANCELLATION_REQUESTED'
  | 'EXPIRED'
  | 'AUTO_RENEW_UPDATED'
  | 'UPDATED';

export interface PaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SubscriptionSummaryDto {
  id: string;
  subscriptionNumber: string;
  businessId: string;
  businessName: string;
  businessEmail: string;
  customerId: string | null;
  customerName: string | null;
  customerEmail: string | null;
  planId: string;
  planName: string;
  planDisplayName: string;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  startDate: string;
  endDate: string | null;
  nextBillingDate: string | null;
  trialStartDate: string | null;
  trialEndDate: string | null;
  autoRenew: boolean;
  status: SubscriptionStatus;
  cancelledAt: string | null;
  cancellationReason: string | null;
  hasPendingChange: boolean;
  hasActiveCancellation: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlanInfoDto {
  id: string;
  name: string;
  displayName: string;
  description: string;
  businessCategory: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  allowMonthly: boolean;
  allowAnnual: boolean;
  trialDays: number;
  status: string;
  maxUsers: number | null;
  maxClients: number | null;
  maxInvoices: number | null;
  maxStorageMb: number | null;
}

export interface SubscriptionBusinessInfoDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  businessType: string;
  city: string;
  state: string;
  country: string;
  address: string;
  gstin: string | null;
  status: string;
}

export interface SubscriptionCustomerInfoDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  country: string | null;
  pincode: string | null;
  status: string;
}

export interface SubscriptionPaymentItemDto {
  id: string;
  transactionId: string;
  planName: string;
  amount: number;
  currency: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export interface SubscriptionInvoiceItemDto {
  id: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: string;
  issuedAt: string;
  dueDate: string | null;
}

export interface SubscriptionHistoryItemDto {
  id: string;
  subscriptionId: string;
  subscriptionNumber?: string;
  businessName?: string;
  eventType: SubscriptionHistoryEventType;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  description: string;
  performedByUserId: string | null;
  performedByEmail: string | null;
  eventDate: string;
  createdAt: string;
}

export interface SubscriptionChangeItemDto {
  id: string;
  subscriptionId: string;
  subscriptionNumber?: string;
  businessName?: string;
  customerName?: string | null;
  changeType: SubscriptionChangeType;
  fromPlanId: string;
  fromPlanName: string;
  toPlanId: string;
  toPlanName: string;
  fromBillingCycle: BillingCycle;
  toBillingCycle: BillingCycle;
  previousAmount: number;
  newAmount: number;
  priceDifference: number;
  currency: string;
  effectiveMode: SubscriptionChangeMode;
  effectiveDate: string;
  status: SubscriptionChangeStatus;
  reason: string | null;
  requestedByUserId: string | null;
  requestedByEmail: string | null;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionCancellationItemDto {
  id: string;
  subscriptionId: string;
  subscriptionNumber: string;
  businessId: string;
  businessName: string;
  customerId: string | null;
  customerName: string | null;
  planId: string;
  planName: string;
  subscriptionStatus: SubscriptionStatus;
  reason: string;
  cancellationType: CancellationType;
  status: CancellationStatus;
  requestedDate: string;
  effectiveDate: string;
  processedAt: string | null;
  requestedByUserId: string | null;
  requestedByEmail: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RenewalItemDto {
  id: string;
  subscriptionNumber: string;
  businessId: string;
  businessName: string;
  customerId: string | null;
  customerName: string | null;
  planId: string;
  planName: string;
  billingCycle: BillingCycle;
  renewalAmount: number;
  currency: string;
  upcomingRenewalDate: string;
  daysUntilRenewal: number;
  autoRenew: boolean;
  status: SubscriptionStatus;
  renewalStatus: RenewalStatus;
}

export interface SubscriptionDetailsDto {
  subscription: SubscriptionSummaryDto;
  business: SubscriptionBusinessInfoDto;
  customer: SubscriptionCustomerInfoDto | null;
  plan: SubscriptionPlanInfoDto;
  history: SubscriptionHistoryItemDto[];
  payments: SubscriptionPaymentItemDto[];
  invoices: SubscriptionInvoiceItemDto[];
  changes: SubscriptionChangeItemDto[];
  cancellations: SubscriptionCancellationItemDto[];
}

export interface SubscriptionDashboardStatsDto {
  totalSubscriptions: number;
  activeSubscriptions: number;
  pendingSubscriptions: number;
  expiredSubscriptions: number;
  cancelledSubscriptions: number;
  upcomingRenewals: number;
  monthlyRecurringRevenue: number;
  currency: string;
  statusDistribution: Array<{
    status: SubscriptionStatus;
    label: string;
    count: number;
    percentage: number;
  }>;
  upcomingRenewalsPreview: RenewalItemDto[];
  recentActivities: SubscriptionHistoryItemDto[];
}

export interface CustomerOptionDto {
  id: string;
  userId: string;
  businessId: string | null;
  fullName: string;
  email: string;
  status: string;
}

export interface ListSubscriptionsResponseDto {
  subscriptions: SubscriptionSummaryDto[];
  pagination: PaginationDto;
}

export interface ListRenewalsResponseDto {
  renewals: RenewalItemDto[];
  pagination: PaginationDto;
  summary: {
    totalUpcoming: number;
    autoRenewEnabled: number;
    autoRenewDisabled: number;
    projectedRevenue: number;
    currency: string;
  };
}

export interface ListHistoryResponseDto {
  history: SubscriptionHistoryItemDto[];
  pagination: PaginationDto;
}

export interface ListChangesResponseDto {
  changes: SubscriptionChangeItemDto[];
  pagination: PaginationDto;
}

export interface ListCancellationsResponseDto {
  cancellations: SubscriptionCancellationItemDto[];
  pagination: PaginationDto;
}

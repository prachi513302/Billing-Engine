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

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SubscriptionSummary {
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

export interface SubscriptionBusinessInfo {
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

export interface SubscriptionCustomerInfo {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  country: string | null;
  pincode: string | null;
  status: string;
}

export interface SubscriptionPlanInfo {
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

export interface SubscriptionPaymentItem {
  id: string;
  transactionId: string;
  planName: string;
  amount: number;
  currency: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export interface SubscriptionInvoiceItem {
  id: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: string;
  issuedAt: string;
  dueDate: string | null;
}

export interface SubscriptionHistoryItem {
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

export interface SubscriptionChangeItem {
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

export interface SubscriptionCancellationItem {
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

export interface RenewalItem {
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

export interface SubscriptionDetails {
  subscription: SubscriptionSummary;
  business: SubscriptionBusinessInfo;
  customer: SubscriptionCustomerInfo | null;
  plan: SubscriptionPlanInfo;
  history: SubscriptionHistoryItem[];
  payments: SubscriptionPaymentItem[];
  invoices: SubscriptionInvoiceItem[];
  changes: SubscriptionChangeItem[];
  cancellations: SubscriptionCancellationItem[];
}

export interface SubscriptionDashboardStats {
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
  upcomingRenewalsPreview: RenewalItem[];
  recentActivities: SubscriptionHistoryItem[];
}

export interface CustomerOption {
  id: string;
  userId: string;
  businessId: string | null;
  fullName: string;
  email: string;
  status: string;
}

export interface SubscriptionListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'ALL' | SubscriptionStatus;
  planId?: string;
  billingCycle?: 'ALL' | BillingCycle;
  startDate?: string;
  endDate?: string;
  sortBy?: 'createdAt' | 'startDate' | 'nextBillingDate' | 'amount' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface SubscriptionListResponse {
  subscriptions: SubscriptionSummary[];
  pagination: PaginationMeta;
}

export interface RenewalListParams {
  page?: number;
  limit?: number;
  range?: RenewalRange;
  startDate?: string;
  endDate?: string;
  autoRenew?: 'ALL' | 'true' | 'false';
  search?: string;
}

export interface RenewalListResponse {
  renewals: RenewalItem[];
  pagination: PaginationMeta;
  summary: {
    totalUpcoming: number;
    autoRenewEnabled: number;
    autoRenewDisabled: number;
    projectedRevenue: number;
    currency: string;
  };
}

export interface HistoryListParams {
  page?: number;
  limit?: number;
  eventType?: 'ALL' | SubscriptionHistoryEventType;
  search?: string;
  startDate?: string;
  endDate?: string;
}

export interface HistoryListResponse {
  history: SubscriptionHistoryItem[];
  pagination: PaginationMeta;
}

export interface ChangeListParams {
  page?: number;
  limit?: number;
  changeType?: 'ALL' | SubscriptionChangeType;
  status?: 'ALL' | SubscriptionChangeStatus;
  search?: string;
}

export interface ChangeListResponse {
  changes: SubscriptionChangeItem[];
  pagination: PaginationMeta;
}

export interface CancellationListParams {
  page?: number;
  limit?: number;
  status?: 'ALL' | CancellationStatus;
  cancellationType?: 'ALL' | CancellationType;
  search?: string;
}

export interface CancellationListResponse {
  cancellations: SubscriptionCancellationItem[];
  pagination: PaginationMeta;
}

export interface CreateSubscriptionPayload {
  businessId: string;
  customerId?: string | null;
  planId: string;
  billingCycle: BillingCycle;
  startDate?: string;
  autoRenew: boolean;
  status: 'PENDING' | 'ACTIVE';
  paymentId?: string | null;
  startTrial?: boolean;
  notes?: string;
}

export interface UpdateSubscriptionPayload {
  status?: SubscriptionStatus;
  autoRenew?: boolean;
  endDate?: string | null;
  nextBillingDate?: string | null;
  paymentId?: string | null;
  isRenewal?: boolean;
  reason?: string;
}

export interface PlanChangePayload {
  newPlanId: string;
  billingCycle?: BillingCycle;
  effectiveMode: SubscriptionChangeMode;
  effectiveDate?: string;
  reason?: string;
}

export interface CancelSubscriptionPayload {
  cancellationType: CancellationType;
  reason: string;
  notes?: string;
}

export function formatSubscriptionDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatSubscriptionDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMoney(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatBillingCycleLabel(cycle: BillingCycle): string {
  return cycle === 'YEARLY' ? 'Yearly' : 'Monthly';
}

export function formatEventLabel(eventType: SubscriptionHistoryEventType): string {
  const map: Record<SubscriptionHistoryEventType, string> = {
    CREATED: 'Created',
    ACTIVATED: 'Activated',
    RENEWED: 'Renewed',
    UPGRADED: 'Upgraded',
    DOWNGRADED: 'Downgraded',
    CANCELLED: 'Cancelled',
    CANCELLATION_REQUESTED: 'Cancellation Requested',
    EXPIRED: 'Expired',
    AUTO_RENEW_UPDATED: 'Auto-Renew Updated',
    UPDATED: 'Updated',
  };
  return map[eventType] ?? eventType;
}

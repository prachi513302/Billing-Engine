export type DashboardPeriod = '7days' | '30days' | '6months' | '1year' | 'custom';

export type InvoiceStatusBucket = 'PAID' | 'PENDING' | 'OVERDUE' | 'DRAFT' | 'CANCELLED';

export type PaymentStatus = 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';

export type SubscriptionStatus = 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';

export type BillingCycle = 'MONTHLY' | 'YEARLY';

export interface DateRangeFilter {
  period: DashboardPeriod;
  startDate?: string;
  endDate?: string;
}

export interface DashboardBusinessProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  businessType: string;
  country: string;
  state: string;
  city: string;
  address: string;
  gstin: string | null;
  status: string;
}

export interface BusinessDashboardOverview {
  totalRevenue: number;
  totalInvoices: number;
  paidInvoices: number;
  pendingInvoices: number;
  overdueInvoices: number;
  draftInvoices: number;
  cancelledInvoices: number;
  totalCustomers: number;
  currency: string;
  business: DashboardBusinessProfile | null;
}

export interface RevenueSeriesPoint {
  label: string;
  date: string;
  revenue: number;
}

export interface InvoiceStatusItem {
  status: InvoiceStatusBucket;
  label: string;
  count: number;
  amount: number;
}

export interface InvoiceGenerationPoint {
  label: string;
  date: string;
  total: number;
  paid: number;
  pending: number;
  overdue: number;
}

export interface PaymentStatusItem {
  status: PaymentStatus;
  label: string;
  count: number;
  amount: number;
}

export interface PaymentTrendPoint {
  label: string;
  date: string;
  successful: number;
  pending: number;
  failed: number;
  refunded: number;
}

export interface BusinessDashboardAnalytics {
  period: DashboardPeriod;
  startDate: string;
  endDate: string;
  granularity: 'day' | 'month';
  currency: string;
  totalRevenueInPeriod: number;
  revenueTrend: RevenueSeriesPoint[];
  invoiceStatus: {
    total: number;
    items: InvoiceStatusItem[];
  };
  invoiceGeneration: InvoiceGenerationPoint[];
  paymentOverview: {
    totalTransactions: number;
    totalCollected: number;
    statusBreakdown: PaymentStatusItem[];
    trend: PaymentTrendPoint[];
  };
}

export interface RecentInvoiceItem {
  id: string;
  invoiceNumber: string;
  status: string;
  effectiveStatus: InvoiceStatusBucket;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  currency: string;
  invoiceDate: string;
  dueDate: string;
  createdAt: string;
}

export interface RecentPaymentItem {
  id: string;
  transactionId: string;
  planName: string;
  amount: number;
  refundedAmount: number;
  netAmount: number;
  currency: string;
  paymentMethod: string | null;
  status: PaymentStatus;
  paymentDate: string;
}

export interface CustomerActivityItem {
  id: string;
  activityType: 'CUSTOMER_JOINED' | 'PURCHASE' | 'TRIAL_STARTED' | 'INVITATION_SENT' | 'INVITATION_ACCEPTED';
  name: string;
  email: string;
  status: string;
  occurredAt: string;
}

export interface BusinessRecentActivity {
  currency: string;
  recentInvoices: RecentInvoiceItem[];
  recentPayments: RecentPaymentItem[];
  recentCustomerActivity: CustomerActivityItem[];
}

export interface BusinessSubscriptionInfo {
  id: string;
  subscriptionNumber: string;
  planId: string;
  planName: string;
  planDisplayName: string;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string | null;
  nextBillingDate: string | null;
  autoRenew: boolean;
  remainingDays: number | null;
  totalDays: number | null;
  isExpiringSoon: boolean;
}

export interface BusinessNotificationItem {
  id: string;
  type: string;
  channel: string;
  title: string;
  message: string;
  reference: string | null;
  outcome: 'SENT' | 'FAILED';
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface BusinessNotificationsResponse {
  notifications: BusinessNotificationItem[];
  unreadCount: number;
}

export const DASHBOARD_PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: '7days', label: '7 Days' },
  { value: '30days', label: '30 Days' },
  { value: '6months', label: '6 Months' },
  { value: '1year', label: '1 Year' },
];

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

export interface DashboardBusinessProfileDto {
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

export interface DashboardOverviewDto {
  totalRevenue: number;
  totalInvoices: number;
  paidInvoices: number;
  pendingInvoices: number;
  overdueInvoices: number;
  draftInvoices: number;
  cancelledInvoices: number;
  totalCustomers: number;
  currency: string;
  business: DashboardBusinessProfileDto | null;
}

export interface RevenueSeriesPointDto {
  label: string;
  date: string;
  revenue: number;
}

export interface InvoiceStatusItemDto {
  status: InvoiceStatusBucket;
  label: string;
  count: number;
  amount: number;
}

export interface InvoiceGenerationPointDto {
  label: string;
  date: string;
  total: number;
  paid: number;
  pending: number;
  overdue: number;
}

export interface PaymentStatusItemDto {
  status: PaymentStatus;
  label: string;
  count: number;
  amount: number;
}

export interface PaymentTrendPointDto {
  label: string;
  date: string;
  successful: number;
  pending: number;
  failed: number;
  refunded: number;
}

export interface DashboardAnalyticsDto {
  period: DashboardPeriod;
  startDate: string;
  endDate: string;
  granularity: 'day' | 'month';
  currency: string;
  totalRevenueInPeriod: number;
  revenueTrend: RevenueSeriesPointDto[];
  invoiceStatus: {
    total: number;
    items: InvoiceStatusItemDto[];
  };
  invoiceGeneration: InvoiceGenerationPointDto[];
  paymentOverview: {
    totalTransactions: number;
    totalCollected: number;
    statusBreakdown: PaymentStatusItemDto[];
    trend: PaymentTrendPointDto[];
  };
}

export interface RecentInvoiceItemDto {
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

export interface RecentPaymentItemDto {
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

export interface CustomerActivityItemDto {
  id: string;
  activityType: 'CUSTOMER_JOINED' | 'PURCHASE' | 'TRIAL_STARTED' | 'INVITATION_SENT' | 'INVITATION_ACCEPTED';
  name: string;
  email: string;
  status: string;
  occurredAt: string;
}

export interface RecentActivityDto {
  currency: string;
  recentInvoices: RecentInvoiceItemDto[];
  recentPayments: RecentPaymentItemDto[];
  recentCustomerActivity: CustomerActivityItemDto[];
}

export interface BusinessSubscriptionDto {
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

export interface BusinessNotificationItemDto {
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

export interface BusinessNotificationsDto {
  notifications: BusinessNotificationItemDto[];
  unreadCount: number;
}

export type RevenuePeriod = '7days' | '30days' | '6months' | '1year';

export type SubscriptionStatus = 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';

export type PaymentStatus = 'SUCCESS' | 'PENDING' | 'FAILED';

export type BusinessStatus = 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';

export interface DashboardOverviewDto {
  totalBusinesses: number;
  activeBusinesses: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  monthlyRecurringRevenue: number;
  totalRevenue: number;
  pendingPayments: number;
  failedPayments: number;
  currency: 'INR';
}

export interface RevenuePointDto {
  label: string;
  date: string;
  revenue: number;
}

export interface RevenueSeriesDto {
  period: RevenuePeriod;
  currency: 'INR';
  totalRevenue: number;
  points: RevenuePointDto[];
}

export interface SubscriptionDistributionItemDto {
  status: SubscriptionStatus;
  label: string;
  count: number;
}

export interface SubscriptionDistributionDto {
  total: number;
  distribution: SubscriptionDistributionItemDto[];
}

export interface RecentBusinessDto {
  id: string;
  name: string;
  email: string;
  registeredAt: string;
  subscriptionPlan: string | null;
  status: BusinessStatus;
}

export interface RecentTransactionDto {
  id: string;
  transactionId: string;
  businessName: string;
  subscriptionPlan: string;
  amount: number;
  currency: string;
  paymentDate: string;
  status: PaymentStatus;
}

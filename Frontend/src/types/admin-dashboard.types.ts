export type RevenuePeriod = '7days' | '30days' | '6months' | '1year';

export type SubscriptionStatus = 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'CANCELLED';

export type PaymentStatus = 'SUCCESS' | 'PENDING' | 'FAILED';

export type BusinessStatus = 'ACTIVE' | 'PENDING_VERIFICATION' | 'SUSPENDED';

export interface DashboardOverview {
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

export interface RevenuePoint {
  label: string;
  date: string;
  revenue: number;
}

export interface RevenueOverview {
  period: RevenuePeriod;
  currency: 'INR';
  totalRevenue: number;
  points: RevenuePoint[];
}

export interface SubscriptionDistributionItem {
  status: SubscriptionStatus;
  label: string;
  count: number;
}

export interface SubscriptionDistribution {
  total: number;
  distribution: SubscriptionDistributionItem[];
}

export interface RecentBusiness {
  id: string;
  name: string;
  email: string;
  registeredAt: string;
  subscriptionPlan: string | null;
  status: BusinessStatus;
}

export interface RecentTransaction {
  id: string;
  transactionId: string;
  businessName: string;
  subscriptionPlan: string;
  amount: number;
  currency: string;
  paymentDate: string;
  status: PaymentStatus;
}

export const REVENUE_PERIOD_OPTIONS: Array<{ value: RevenuePeriod; label: string }> = [
  { value: '7days', label: 'Last 7 Days' },
  { value: '30days', label: 'Last 30 Days' },
  { value: '6months', label: 'Last 6 Months' },
  { value: '1year', label: 'Last 1 Year' },
];

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactINR(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return '₹0';
  if (amount >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(1)}Cr`;
  if (amount >= 100_000) return `₹${(amount / 100_000).toFixed(1)}L`;
  if (amount >= 1_000) return `₹${(amount / 1_000).toFixed(0)}k`;
  return `₹${amount}`;
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export type ReportType = 'sales' | 'revenue' | 'invoices' | 'payments' | 'subscriptions';

export type ExportFormat = 'pdf' | 'excel' | 'csv';

export type SortOrder = 'asc' | 'desc';

export type DatePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'custom';

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ReportFilterParams {
  startDate?: string;
  endDate?: string;
  businessId?: string;
  status?: string;
  paymentMethod?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: SortOrder;
  subscriptionScope?: 'all' | 'customer' | 'business';
}

export interface BusinessOption {
  id: string;
  name: string;
  email: string;
  status: string;
}

export interface ReportMeta {
  reportType: ReportType;
  title: string;
  generatedAt: string;
  dateRange: {
    startDate: string | null;
    endDate: string | null;
  };
  filters: {
    businessId: string | null;
    businessName: string | null;
    status: string | null;
    paymentMethod: string | null;
    search: string | null;
  };
  currency: string;
}

/* ── Sales Report ─────────────────────────────────────────────────────────── */

export interface SalesSummary {
  totalSales: number;
  monthlySales: number;
  dailySales: number;
  collectedAmount: number;
  outstandingAmount: number;
  salesGrowthPercentage: number;
  invoiceCount: number;
  currency: string;
}

export interface SalesTrendPoint {
  period: string;
  label: string;
  salesAmount: number;
  collectedAmount: number;
  invoiceCount: number;
}

export interface SalesBreakdownItem {
  name: string;
  salesAmount: number;
  collectedAmount: number;
  count: number;
}

export interface SalesReportRow {
  id: string;
  invoiceNumber: string;
  businessId: string;
  businessName: string;
  customerName: string | null;
  invoiceDate: string;
  dueDate: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
  currency: string;
}

export interface SalesReportResponse {
  meta: ReportMeta;
  summary: SalesSummary;
  monthlyTrend: SalesTrendPoint[];
  salesByBusiness: SalesBreakdownItem[];
  salesByCustomer: SalesBreakdownItem[];
  salesByProduct: SalesBreakdownItem[];
  rows: SalesReportRow[];
  pagination: Pagination;
}

/* ── Revenue Report ───────────────────────────────────────────────────────── */

export interface RevenueSummary {
  totalCollectedRevenue: number;
  monthlyCollectedRevenue: number;
  dailyCollectedRevenue: number;
  revenueGrowthPercentage: number;
  totalRefundAmount: number;
  netCollectedRevenue: number;
  subscriptionRevenue: number;
  invoiceCollections: number;
  transactionCount: number;
  currency: string;
}

export interface RevenueTrendPoint {
  period: string;
  label: string;
  collectedRevenue: number;
  refundAmount: number;
  subscriptionRevenue: number;
  invoiceCollections: number;
}

export interface RevenueBreakdownItem {
  name: string;
  amount: number;
  count: number;
}

export interface RevenueReportRow {
  id: string;
  transactionId: string;
  businessId: string;
  businessName: string;
  planName: string;
  paymentMethod: string;
  revenueSource: 'SUBSCRIPTION' | 'INVOICE' | 'BOTH' | 'DIRECT';
  paymentDate: string;
  amount: number;
  currency: string;
  status: string;
}

export interface RevenueReportResponse {
  meta: ReportMeta;
  summary: RevenueSummary;
  monthlyTrend: RevenueTrendPoint[];
  revenueByBusiness: RevenueBreakdownItem[];
  revenueByPaymentMethod: RevenueBreakdownItem[];
  rows: RevenueReportRow[];
  pagination: Pagination;
}

/* ── Invoice Report ───────────────────────────────────────────────────────── */

export interface InvoiceSummary {
  totalInvoices: number;
  paidInvoices: number;
  unpaidInvoices: number;
  partiallyPaidInvoices: number;
  overdueInvoices: number;
  draftInvoices: number;
  cancelledInvoices: number;
  totalInvoiceAmount: number;
  totalPaidAmount: number;
  totalOutstandingAmount: number;
  currency: string;
}

export interface StatusDistributionItem {
  status: string;
  label: string;
  count: number;
  amount: number;
}

export interface InvoiceTrendPoint {
  period: string;
  label: string;
  invoiceCount: number;
  totalAmount: number;
  paidAmount: number;
}

export interface InvoiceReportRow {
  id: string;
  invoiceNumber: string;
  businessName: string;
  customerName: string | null;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  invoiceStatus: string;
  currency: string;
}

export interface InvoiceReportResponse {
  meta: ReportMeta;
  summary: InvoiceSummary;
  statusDistribution: StatusDistributionItem[];
  monthlyGeneration: InvoiceTrendPoint[];
  rows: InvoiceReportRow[];
  pagination: Pagination;
}

/* ── Payment Report ───────────────────────────────────────────────────────── */

export interface PaymentSummary {
  totalTransactions: number;
  successfulPayments: number;
  failedPayments: number;
  pendingPayments: number;
  refundedPayments: number;
  totalSuccessfulAmount: number;
  totalRefundAmount: number;
  paymentSuccessRate: number;
  currency: string;
}

export interface PaymentTrendPoint {
  period: string;
  label: string;
  successfulAmount: number;
  failedAmount: number;
  pendingAmount: number;
  transactionCount: number;
}

export interface PaymentReportRow {
  id: string;
  transactionId: string;
  businessName: string;
  customerName: string | null;
  invoiceNumber: string | null;
  paymentDate: string;
  paymentMethod: string;
  transactionAmount: number;
  paymentStatus: string;
  referenceId: string | null;
  currency: string;
}

export interface PaymentReportResponse {
  meta: ReportMeta;
  summary: PaymentSummary;
  monthlyTrend: PaymentTrendPoint[];
  statusDistribution: StatusDistributionItem[];
  methodDistribution: RevenueBreakdownItem[];
  rows: PaymentReportRow[];
  pagination: Pagination;
}

/* ── Subscription Report ──────────────────────────────────────────────────── */

export interface SubscriptionSummary {
  totalSubscriptions: number;
  activeSubscriptions: number;
  trialSubscriptions: number;
  expiredSubscriptions: number;
  cancelledSubscriptions: number;
  pendingSubscriptions: number;
  upcomingRenewals: number;
  monthlyRenewals: number;
  subscriptionGrowthPercentage: number;
  customerSubscriptions: number;
  businessSubscriptions: number;
  currency: string;
}

export interface SubscriptionTrendPoint {
  period: string;
  label: string;
  newSubscriptions: number;
  activeCumulative: number;
  cancelledSubscriptions: number;
}

export interface PlanDistributionItem {
  planName: string;
  count: number;
  revenueValue: number;
}

export interface SubscriptionReportRow {
  id: string;
  subscriptionNumber: string;
  customerName: string | null;
  customerEmail: string | null;
  businessName: string;
  subscriptionPlan: string;
  scope: 'CUSTOMER' | 'BUSINESS';
  startDate: string;
  endDate: string | null;
  nextRenewalDate: string | null;
  subscriptionAmount: number;
  billingCycle: string;
  subscriptionStatus: string;
  currency: string;
}

export interface SubscriptionReportResponse {
  meta: ReportMeta;
  summary: SubscriptionSummary;
  growthTrend: SubscriptionTrendPoint[];
  statusDistribution: StatusDistributionItem[];
  planDistribution: PlanDistributionItem[];
  rows: SubscriptionReportRow[];
  pagination: Pagination;
}

/* ── Formatting helpers ───────────────────────────────────────────────────── */

export function formatReportCurrency(amount: number, currency = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatReportDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatReportStatus(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function getStatusBadgeClasses(status: string): string {
  switch (status.toUpperCase()) {
    case 'PAID':
    case 'SUCCESS':
    case 'ACTIVE':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'PARTIALLY_PAID':
    case 'PENDING':
    case 'ISSUED':
    case 'TRIAL':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'OVERDUE':
    case 'FAILED':
    case 'CANCELLED':
    case 'EXPIRED':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'REFUNDED':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'DRAFT':
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

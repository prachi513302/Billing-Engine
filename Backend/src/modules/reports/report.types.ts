export type ReportType = 'sales' | 'revenue' | 'invoices' | 'payments' | 'subscriptions';

export type ExportFormat = 'pdf' | 'excel' | 'csv';

export type SortOrder = 'asc' | 'desc';

export interface PaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ReportFilterDto {
  startDate?: string;
  endDate?: string;
  businessId?: string;
  status?: string;
  paymentMethod?: string;
  search?: string;
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder: SortOrder;
  subscriptionScope?: 'all' | 'customer' | 'business';
}

export interface BusinessOptionDto {
  id: string;
  name: string;
  email: string;
  status: string;
}

export interface ReportMetaDto {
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

export interface SalesSummaryDto {
  totalSales: number;
  monthlySales: number;
  dailySales: number;
  collectedAmount: number;
  outstandingAmount: number;
  salesGrowthPercentage: number;
  invoiceCount: number;
  currency: string;
}

export interface SalesTrendPointDto {
  period: string;
  label: string;
  salesAmount: number;
  collectedAmount: number;
  invoiceCount: number;
}

export interface SalesBreakdownItemDto {
  name: string;
  salesAmount: number;
  collectedAmount: number;
  count: number;
}

export interface SalesReportRowDto {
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

export interface SalesReportResponseDto {
  meta: ReportMetaDto;
  summary: SalesSummaryDto;
  monthlyTrend: SalesTrendPointDto[];
  salesByBusiness: SalesBreakdownItemDto[];
  salesByCustomer: SalesBreakdownItemDto[];
  salesByProduct: SalesBreakdownItemDto[];
  rows: SalesReportRowDto[];
  pagination: PaginationDto;
}

/* ── Revenue Report ───────────────────────────────────────────────────────── */

export interface RevenueSummaryDto {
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

export interface RevenueTrendPointDto {
  period: string;
  label: string;
  collectedRevenue: number;
  refundAmount: number;
  subscriptionRevenue: number;
  invoiceCollections: number;
}

export interface RevenueBreakdownItemDto {
  name: string;
  amount: number;
  count: number;
}

export interface RevenueReportRowDto {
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

export interface RevenueReportResponseDto {
  meta: ReportMetaDto;
  summary: RevenueSummaryDto;
  monthlyTrend: RevenueTrendPointDto[];
  revenueByBusiness: RevenueBreakdownItemDto[];
  revenueByPaymentMethod: RevenueBreakdownItemDto[];
  rows: RevenueReportRowDto[];
  pagination: PaginationDto;
}

/* ── Invoice Report ───────────────────────────────────────────────────────── */

export interface InvoiceSummaryDto {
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

export interface StatusDistributionItemDto {
  status: string;
  label: string;
  count: number;
  amount: number;
}

export interface InvoiceTrendPointDto {
  period: string;
  label: string;
  invoiceCount: number;
  totalAmount: number;
  paidAmount: number;
}

export interface InvoiceReportRowDto {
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

export interface InvoiceReportResponseDto {
  meta: ReportMetaDto;
  summary: InvoiceSummaryDto;
  statusDistribution: StatusDistributionItemDto[];
  monthlyGeneration: InvoiceTrendPointDto[];
  rows: InvoiceReportRowDto[];
  pagination: PaginationDto;
}

/* ── Payment Report ───────────────────────────────────────────────────────── */

export interface PaymentSummaryDto {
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

export interface PaymentTrendPointDto {
  period: string;
  label: string;
  successfulAmount: number;
  failedAmount: number;
  pendingAmount: number;
  transactionCount: number;
}

export interface PaymentReportRowDto {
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

export interface PaymentReportResponseDto {
  meta: ReportMetaDto;
  summary: PaymentSummaryDto;
  monthlyTrend: PaymentTrendPointDto[];
  statusDistribution: StatusDistributionItemDto[];
  methodDistribution: RevenueBreakdownItemDto[];
  rows: PaymentReportRowDto[];
  pagination: PaginationDto;
}

/* ── Subscription Report ──────────────────────────────────────────────────── */

export interface SubscriptionSummaryDto {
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

export interface SubscriptionTrendPointDto {
  period: string;
  label: string;
  newSubscriptions: number;
  activeCumulative: number;
  cancelledSubscriptions: number;
}

export interface PlanDistributionItemDto {
  planName: string;
  count: number;
  revenueValue: number;
}

export interface SubscriptionReportRowDto {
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

export interface SubscriptionReportResponseDto {
  meta: ReportMetaDto;
  summary: SubscriptionSummaryDto;
  growthTrend: SubscriptionTrendPointDto[];
  statusDistribution: StatusDistributionItemDto[];
  planDistribution: PlanDistributionItemDto[];
  rows: SubscriptionReportRowDto[];
  pagination: PaginationDto;
}

/* ── Export Helper Types ──────────────────────────────────────────────────── */

export interface ExportColumn {
  key: string;
  header: string;
  width?: number;
  align?: 'left' | 'right' | 'center';
}

export interface ExportSummaryItem {
  label: string;
  value: string;
}

export interface ExportPayload {
  title: string;
  filenameBase: string;
  generatedAt: string;
  dateRangeLabel: string;
  filterSummary: string;
  summary: ExportSummaryItem[];
  columns: ExportColumn[];
  rows: Array<Record<string, string | number>>;
}

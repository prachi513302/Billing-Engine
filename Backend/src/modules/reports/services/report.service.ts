import type {
  BusinessOptionDto,
  ExportFormat,
  ExportPayload,
  InvoiceReportResponseDto,
  PaymentReportResponseDto,
  ReportFilterDto,
  ReportMetaDto,
  ReportType,
  RevenueReportResponseDto,
  SalesReportResponseDto,
  SubscriptionReportResponseDto,
} from '../report.types';
import type { ReportRepository } from '../repositories/report.repository';
import {
  buildPagination,
  formatCurrency,
  formatDisplayDate,
  formatStatusLabel,
} from '../utils/reportCalculations';
import { generateReportExport } from '../utils/reportExport';

function buildDateRangeLabel(filters: ReportFilterDto): string {
  if (filters.startDate && filters.endDate) {
    return `${filters.startDate} to ${filters.endDate}`;
  }
  if (filters.startDate) return `From ${filters.startDate}`;
  if (filters.endDate) return `Up to ${filters.endDate}`;
  return 'All Time';
}

function buildFilterSummary(meta: ReportMetaDto): string {
  const parts: string[] = [];
  if (meta.filters.businessName) parts.push(`Business: ${meta.filters.businessName}`);
  if (meta.filters.status) parts.push(`Status: ${formatStatusLabel(meta.filters.status)}`);
  if (meta.filters.paymentMethod) parts.push(`Method: ${meta.filters.paymentMethod}`);
  if (meta.filters.search) parts.push(`Search: "${meta.filters.search}"`);
  return parts.length > 0 ? parts.join(' | ') : 'No extra filters applied';
}

export function createReportService(repository: ReportRepository) {
  async function buildMeta(
    reportType: ReportType,
    title: string,
    filters: ReportFilterDto,
  ): Promise<ReportMetaDto> {
    const businessName = filters.businessId
      ? await repository.getBusinessNameById(filters.businessId)
      : null;

    return {
      reportType,
      title,
      generatedAt: new Date().toISOString(),
      dateRange: {
        startDate: filters.startDate ?? null,
        endDate: filters.endDate ?? null,
      },
      filters: {
        businessId: filters.businessId ?? null,
        businessName,
        status: filters.status && filters.status.toUpperCase() !== 'ALL' ? filters.status : null,
        paymentMethod:
          filters.paymentMethod && filters.paymentMethod.toUpperCase() !== 'ALL'
            ? filters.paymentMethod
            : null,
        search: filters.search?.trim() || null,
      },
      currency: 'INR',
    };
  }

  async function listBusinessOptions(): Promise<BusinessOptionDto[]> {
    return repository.listBusinessOptions();
  }

  async function getSalesReport(filters: ReportFilterDto): Promise<SalesReportResponseDto> {
    const [meta, raw] = await Promise.all([
      buildMeta('sales', 'Sales Report', filters),
      repository.getSalesReport(filters, false),
    ]);

    return {
      meta,
      summary: raw.summary,
      monthlyTrend: raw.monthlyTrend,
      salesByBusiness: raw.salesByBusiness,
      salesByCustomer: raw.salesByCustomer,
      salesByProduct: raw.salesByProduct,
      rows: raw.rows,
      pagination: buildPagination(filters.page, filters.limit, raw.total),
    };
  }

  async function exportSalesReport(format: ExportFormat, filters: ReportFilterDto) {
    const [meta, raw] = await Promise.all([
      buildMeta('sales', 'Sales Report', filters),
      repository.getSalesReport(filters, true),
    ]);

    const payload: ExportPayload = {
      title: meta.title,
      filenameBase: 'billsphere-sales-report',
      generatedAt: meta.generatedAt,
      dateRangeLabel: buildDateRangeLabel(filters),
      filterSummary: buildFilterSummary(meta),
      summary: [
        { label: 'Total Sales (Invoiced)', value: formatCurrency(raw.summary.totalSales) },
        { label: 'Monthly Sales', value: formatCurrency(raw.summary.monthlySales) },
        { label: 'Collected Amount', value: formatCurrency(raw.summary.collectedAmount) },
        { label: 'Sales Growth', value: `${raw.summary.salesGrowthPercentage}%` },
      ],
      columns: [
        { key: 'invoiceNumber', header: 'Invoice #', width: 18 },
        { key: 'businessName', header: 'Business', width: 22 },
        { key: 'customerName', header: 'Customer', width: 20 },
        { key: 'invoiceDate', header: 'Invoice Date', width: 14 },
        { key: 'totalAmount', header: 'Total Amount', width: 16, align: 'right' },
        { key: 'paidAmount', header: 'Paid Amount', width: 16, align: 'right' },
        { key: 'outstandingAmount', header: 'Outstanding', width: 16, align: 'right' },
        { key: 'status', header: 'Status', width: 14 },
      ],
      rows: raw.rows.map((r) => ({
        invoiceNumber: r.invoiceNumber,
        businessName: r.businessName,
        customerName: r.customerName ?? 'Direct / Unlinked',
        invoiceDate: formatDisplayDate(r.invoiceDate),
        totalAmount: formatCurrency(r.totalAmount, r.currency),
        paidAmount: formatCurrency(r.paidAmount, r.currency),
        outstandingAmount: formatCurrency(r.outstandingAmount, r.currency),
        status: formatStatusLabel(r.status),
      })),
    };

    return generateReportExport(format, payload);
  }

  async function getRevenueReport(filters: ReportFilterDto): Promise<RevenueReportResponseDto> {
    const [meta, raw] = await Promise.all([
      buildMeta('revenue', 'Revenue Report', filters),
      repository.getRevenueReport(filters, false),
    ]);

    return {
      meta,
      summary: raw.summary,
      monthlyTrend: raw.monthlyTrend,
      revenueByBusiness: raw.revenueByBusiness,
      revenueByPaymentMethod: raw.revenueByPaymentMethod,
      rows: raw.rows,
      pagination: buildPagination(filters.page, filters.limit, raw.total),
    };
  }

  async function exportRevenueReport(format: ExportFormat, filters: ReportFilterDto) {
    const [meta, raw] = await Promise.all([
      buildMeta('revenue', 'Revenue Report', filters),
      repository.getRevenueReport(filters, true),
    ]);

    const payload: ExportPayload = {
      title: meta.title,
      filenameBase: 'billsphere-revenue-report',
      generatedAt: meta.generatedAt,
      dateRangeLabel: buildDateRangeLabel(filters),
      filterSummary: buildFilterSummary(meta),
      summary: [
        { label: 'Total Collected Revenue', value: formatCurrency(raw.summary.totalCollectedRevenue) },
        { label: 'Subscription Revenue', value: formatCurrency(raw.summary.subscriptionRevenue) },
        { label: 'Invoice Collections', value: formatCurrency(raw.summary.invoiceCollections) },
        { label: 'Refunds / Credit Notes', value: formatCurrency(raw.summary.totalRefundAmount) },
      ],
      columns: [
        { key: 'transactionId', header: 'Transaction ID', width: 22 },
        { key: 'businessName', header: 'Business', width: 22 },
        { key: 'revenueSource', header: 'Source', width: 14 },
        { key: 'planName', header: 'Plan / Item', width: 18 },
        { key: 'paymentMethod', header: 'Payment Method', width: 18 },
        { key: 'paymentDate', header: 'Payment Date', width: 14 },
        { key: 'amount', header: 'Amount', width: 16, align: 'right' },
      ],
      rows: raw.rows.map((r) => ({
        transactionId: r.transactionId,
        businessName: r.businessName,
        revenueSource: formatStatusLabel(r.revenueSource),
        planName: r.planName,
        paymentMethod: r.paymentMethod,
        paymentDate: formatDisplayDate(r.paymentDate),
        amount: formatCurrency(r.amount, r.currency),
      })),
    };

    return generateReportExport(format, payload);
  }

  async function getInvoiceReport(filters: ReportFilterDto): Promise<InvoiceReportResponseDto> {
    const [meta, raw] = await Promise.all([
      buildMeta('invoices', 'Invoice Report', filters),
      repository.getInvoiceReport(filters, false),
    ]);

    return {
      meta,
      summary: raw.summary,
      statusDistribution: raw.statusDistribution,
      monthlyGeneration: raw.monthlyGeneration,
      rows: raw.rows,
      pagination: buildPagination(filters.page, filters.limit, raw.total),
    };
  }

  async function exportInvoiceReport(format: ExportFormat, filters: ReportFilterDto) {
    const [meta, raw] = await Promise.all([
      buildMeta('invoices', 'Invoice Report', filters),
      repository.getInvoiceReport(filters, true),
    ]);

    const payload: ExportPayload = {
      title: meta.title,
      filenameBase: 'billsphere-invoice-report',
      generatedAt: meta.generatedAt,
      dateRangeLabel: buildDateRangeLabel(filters),
      filterSummary: buildFilterSummary(meta),
      summary: [
        { label: 'Total Invoices', value: String(raw.summary.totalInvoices) },
        { label: 'Total Invoice Amount', value: formatCurrency(raw.summary.totalInvoiceAmount) },
        { label: 'Total Paid Amount', value: formatCurrency(raw.summary.totalPaidAmount) },
        { label: 'Total Outstanding', value: formatCurrency(raw.summary.totalOutstandingAmount) },
      ],
      columns: [
        { key: 'invoiceNumber', header: 'Invoice Number', width: 18 },
        { key: 'businessName', header: 'Business Name', width: 22 },
        { key: 'customerName', header: 'Customer Name', width: 20 },
        { key: 'invoiceDate', header: 'Invoice Date', width: 14 },
        { key: 'dueDate', header: 'Due Date', width: 14 },
        { key: 'totalAmount', header: 'Total Amount', width: 15, align: 'right' },
        { key: 'paidAmount', header: 'Paid Amount', width: 15, align: 'right' },
        { key: 'outstandingAmount', header: 'Outstanding Amount', width: 16, align: 'right' },
        { key: 'invoiceStatus', header: 'Status', width: 14 },
      ],
      rows: raw.rows.map((r) => ({
        invoiceNumber: r.invoiceNumber,
        businessName: r.businessName,
        customerName: r.customerName ?? '—',
        invoiceDate: formatDisplayDate(r.invoiceDate),
        dueDate: formatDisplayDate(r.dueDate),
        totalAmount: formatCurrency(r.totalAmount, r.currency),
        paidAmount: formatCurrency(r.paidAmount, r.currency),
        outstandingAmount: formatCurrency(r.outstandingAmount, r.currency),
        invoiceStatus: formatStatusLabel(r.invoiceStatus),
      })),
    };

    return generateReportExport(format, payload);
  }

  async function getPaymentReport(filters: ReportFilterDto): Promise<PaymentReportResponseDto> {
    const [meta, raw] = await Promise.all([
      buildMeta('payments', 'Payment Report', filters),
      repository.getPaymentReport(filters, false),
    ]);

    return {
      meta,
      summary: raw.summary,
      monthlyTrend: raw.monthlyTrend,
      statusDistribution: raw.statusDistribution,
      methodDistribution: raw.methodDistribution,
      rows: raw.rows,
      pagination: buildPagination(filters.page, filters.limit, raw.total),
    };
  }

  async function exportPaymentReport(format: ExportFormat, filters: ReportFilterDto) {
    const [meta, raw] = await Promise.all([
      buildMeta('payments', 'Payment Report', filters),
      repository.getPaymentReport(filters, true),
    ]);

    const payload: ExportPayload = {
      title: meta.title,
      filenameBase: 'billsphere-payment-report',
      generatedAt: meta.generatedAt,
      dateRangeLabel: buildDateRangeLabel(filters),
      filterSummary: buildFilterSummary(meta),
      summary: [
        { label: 'Total Transactions', value: String(raw.summary.totalTransactions) },
        { label: 'Successful Amount', value: formatCurrency(raw.summary.totalSuccessfulAmount) },
        { label: 'Refund Amount', value: formatCurrency(raw.summary.totalRefundAmount) },
        { label: 'Success Rate', value: `${raw.summary.paymentSuccessRate}%` },
      ],
      columns: [
        { key: 'transactionId', header: 'Transaction ID', width: 20 },
        { key: 'businessName', header: 'Business Name', width: 20 },
        { key: 'customerName', header: 'Customer Name', width: 18 },
        { key: 'invoiceNumber', header: 'Invoice #', width: 16 },
        { key: 'paymentDate', header: 'Payment Date', width: 14 },
        { key: 'paymentMethod', header: 'Method', width: 16 },
        { key: 'transactionAmount', header: 'Amount', width: 15, align: 'right' },
        { key: 'paymentStatus', header: 'Status', width: 13 },
        { key: 'referenceId', header: 'Reference ID', width: 18 },
      ],
      rows: raw.rows.map((r) => ({
        transactionId: r.transactionId,
        businessName: r.businessName,
        customerName: r.customerName ?? '—',
        invoiceNumber: r.invoiceNumber ?? '—',
        paymentDate: formatDisplayDate(r.paymentDate),
        paymentMethod: r.paymentMethod,
        transactionAmount: formatCurrency(r.transactionAmount, r.currency),
        paymentStatus: formatStatusLabel(r.paymentStatus),
        referenceId: r.referenceId ?? '—',
      })),
    };

    return generateReportExport(format, payload);
  }

  async function getSubscriptionReport(
    filters: ReportFilterDto,
  ): Promise<SubscriptionReportResponseDto> {
    const [meta, raw] = await Promise.all([
      buildMeta('subscriptions', 'Subscription Report', filters),
      repository.getSubscriptionReport(filters, false),
    ]);

    return {
      meta,
      summary: raw.summary,
      growthTrend: raw.growthTrend,
      statusDistribution: raw.statusDistribution,
      planDistribution: raw.planDistribution,
      rows: raw.rows,
      pagination: buildPagination(filters.page, filters.limit, raw.total),
    };
  }

  async function exportSubscriptionReport(format: ExportFormat, filters: ReportFilterDto) {
    const [meta, raw] = await Promise.all([
      buildMeta('subscriptions', 'Subscription Report', filters),
      repository.getSubscriptionReport(filters, true),
    ]);

    const payload: ExportPayload = {
      title: meta.title,
      filenameBase: 'billsphere-subscription-report',
      generatedAt: meta.generatedAt,
      dateRangeLabel: buildDateRangeLabel(filters),
      filterSummary: buildFilterSummary(meta),
      summary: [
        { label: 'Total Subscriptions', value: String(raw.summary.totalSubscriptions) },
        { label: 'Active Subscriptions', value: String(raw.summary.activeSubscriptions) },
        { label: 'Upcoming Renewals (30d)', value: String(raw.summary.upcomingRenewals) },
        { label: 'Growth', value: `${raw.summary.subscriptionGrowthPercentage}%` },
      ],
      columns: [
        { key: 'customerName', header: 'Customer Name', width: 18 },
        { key: 'customerEmail', header: 'Customer Email', width: 22 },
        { key: 'businessName', header: 'Business Name', width: 20 },
        { key: 'subscriptionPlan', header: 'Plan', width: 16 },
        { key: 'startDate', header: 'Start Date', width: 13 },
        { key: 'endDate', header: 'End Date', width: 13 },
        { key: 'nextRenewalDate', header: 'Next Renewal', width: 13 },
        { key: 'subscriptionAmount', header: 'Amount', width: 14, align: 'right' },
        { key: 'billingCycle', header: 'Cycle', width: 11 },
        { key: 'subscriptionStatus', header: 'Status', width: 12 },
      ],
      rows: raw.rows.map((r) => ({
        customerName: r.customerName ?? 'Business Tenant',
        customerEmail: r.customerEmail ?? '—',
        businessName: r.businessName,
        subscriptionPlan: r.subscriptionPlan,
        startDate: formatDisplayDate(r.startDate),
        endDate: formatDisplayDate(r.endDate),
        nextRenewalDate: formatDisplayDate(r.nextRenewalDate),
        subscriptionAmount: formatCurrency(r.subscriptionAmount, r.currency),
        billingCycle: formatStatusLabel(r.billingCycle),
        subscriptionStatus: formatStatusLabel(r.subscriptionStatus),
      })),
    };

    return generateReportExport(format, payload);
  }

  return {
    listBusinessOptions,
    getSalesReport,
    exportSalesReport,
    getRevenueReport,
    exportRevenueReport,
    getInvoiceReport,
    exportInvoiceReport,
    getPaymentReport,
    exportPaymentReport,
    getSubscriptionReport,
    exportSubscriptionReport,
  };
}

export type ReportService = ReturnType<typeof createReportService>;

'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileEdit,
  FileText,
  IndianRupee,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { ExportDropdown } from '@/components/reports/ExportDropdown';
import { InvoiceChart } from '@/components/reports/InvoiceChart';
import { ReportFilters } from '@/components/reports/ReportFilters';
import { ReportHeader } from '@/components/reports/ReportHeader';
import { ReportTable, type ReportTableColumn } from '@/components/reports/ReportTable';
import { StatCard } from '@/components/reports/StatCard';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useInvoiceReport, useReportBusinessOptions } from '@/hooks/useReports';
import {
  formatReportCurrency,
  formatReportDate,
  formatReportStatus,
  getStatusBadgeClasses,
  type DatePreset,
  type InvoiceReportRow,
  type ReportFilterParams,
} from '@/types/report.types';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'PAID', label: 'Paid' },
  { value: 'UNPAID', label: 'Unpaid' },
  { value: 'ISSUED', label: 'Issued' },
  { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const COLUMNS: ReportTableColumn<InvoiceReportRow>[] = [
  {
    key: 'invoiceNumber',
    label: 'Invoice Number',
    sortKey: 'invoiceNumber',
    render: (r) => <span className="font-mono font-semibold text-[#2563EB]">{r.invoiceNumber}</span>,
  },
  {
    key: 'businessName',
    label: 'Business Name',
    sortKey: 'businessName',
    render: (r) => <span className="font-medium text-[#0F172A]">{r.businessName}</span>,
  },
  {
    key: 'customerName',
    label: 'Customer Name',
    sortKey: 'customerName',
    render: (r) => r.customerName ?? <span className="text-slate-400">—</span>,
  },
  {
    key: 'invoiceDate',
    label: 'Invoice Date',
    sortKey: 'invoiceDate',
    render: (r) => formatReportDate(r.invoiceDate),
  },
  {
    key: 'dueDate',
    label: 'Due Date',
    sortKey: 'dueDate',
    render: (r) => formatReportDate(r.dueDate),
  },
  {
    key: 'totalAmount',
    label: 'Total Amount',
    sortKey: 'totalAmount',
    align: 'right',
    render: (r) => <span className="font-semibold">{formatReportCurrency(r.totalAmount, r.currency)}</span>,
  },
  {
    key: 'paidAmount',
    label: 'Paid Amount',
    sortKey: 'paidAmount',
    align: 'right',
    render: (r) => <span className="text-emerald-700 font-medium">{formatReportCurrency(r.paidAmount, r.currency)}</span>,
  },
  {
    key: 'outstandingAmount',
    label: 'Outstanding Amount',
    sortKey: 'outstandingAmount',
    align: 'right',
    render: (r) => (
      <span className={r.outstandingAmount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}>
        {formatReportCurrency(r.outstandingAmount, r.currency)}
      </span>
    ),
  },
  {
    key: 'invoiceStatus',
    label: 'Invoice Status',
    sortKey: 'invoiceStatus',
    render: (r) => (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(r.invoiceStatus)}`}
      >
        {formatReportStatus(r.invoiceStatus)}
      </span>
    ),
  },
];

function InvoiceReportContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [preset, setPreset] = useState<DatePreset>('all');
  const [filters, setFilters] = useState<ReportFilterParams>({
    page: 1,
    limit: 10,
    sortBy: 'invoiceDate',
    sortOrder: 'desc',
  });

  const businessesQuery = useReportBusinessOptions(isAuthorized);
  const reportQuery = useInvoiceReport(filters, isAuthorized);
  const summary = reportQuery.data?.summary;

  const handleSort = (sortKey: string) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: sortKey,
      sortOrder: prev.sortBy === sortKey && prev.sortOrder === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  return (
    <div className="space-y-6">
      <ReportHeader
        title="Invoice Reports"
        description="Analyze invoice generation, payment lifecycle statuses, total billed amounts, and outstanding balances."
        actions={<ExportDropdown reportType="invoices" filters={filters} />}
      />

      <ReportFilters
        filters={filters}
        preset={preset}
        businesses={businessesQuery.data ?? []}
        statusOptions={STATUS_OPTIONS}
        searchPlaceholder="Search invoice #, business, or customer..."
        onPresetChange={(nextPreset, startDate, endDate) => {
          setPreset(nextPreset);
          setFilters((prev) => ({ ...prev, startDate, endDate, page: 1 }));
        }}
        onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        onReset={() => {
          setPreset('all');
          setFilters({ page: 1, limit: 10, sortBy: 'invoiceDate', sortOrder: 'desc' });
        }}
      />

      {/* Amount KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Invoices"
          value={summary?.totalInvoices ?? 0}
          subtitle={`${summary?.draftInvoices ?? 0} draft • ${summary?.cancelledInvoices ?? 0} cancelled`}
          icon={<FileText className="h-5 w-5" />}
          accent="blue"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Total Invoice Amount"
          value={formatReportCurrency(summary?.totalInvoiceAmount ?? 0)}
          icon={<IndianRupee className="h-5 w-5" />}
          accent="indigo"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Total Paid Amount"
          value={formatReportCurrency(summary?.totalPaidAmount ?? 0)}
          subtitle={`${summary?.paidInvoices ?? 0} paid invoices`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Outstanding Amount"
          value={formatReportCurrency(summary?.totalOutstandingAmount ?? 0)}
          subtitle={`${summary?.overdueInvoices ?? 0} overdue`}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="red"
          isLoading={reportQuery.isLoading}
        />
      </div>

      {/* Status Breakdown Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Paid', value: summary?.paidInvoices ?? 0, icon: CheckCircle2, color: 'text-emerald-700' },
          { label: 'Unpaid', value: summary?.unpaidInvoices ?? 0, icon: Clock, color: 'text-blue-700' },
          { label: 'Partial', value: summary?.partiallyPaidInvoices ?? 0, icon: Clock, color: 'text-amber-700' },
          { label: 'Overdue', value: summary?.overdueInvoices ?? 0, icon: AlertTriangle, color: 'text-red-700' },
          { label: 'Draft', value: summary?.draftInvoices ?? 0, icon: FileEdit, color: 'text-slate-600' },
          { label: 'Cancelled', value: summary?.cancelledInvoices ?? 0, icon: Ban, color: 'text-slate-500' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 py-2.5 flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Icon className={`h-3.5 w-3.5 ${item.color}`} aria-hidden="true" />
                {item.label}
              </span>
              <span className="text-sm font-bold text-[#0F172A] tabular-nums">{item.value}</span>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <InvoiceChart
        statusDistribution={reportQuery.data?.statusDistribution ?? []}
        monthlyGeneration={reportQuery.data?.monthlyGeneration ?? []}
        isLoading={reportQuery.isLoading}
      />

      {/* Table */}
      <ReportTable
        title="Detailed Invoice Report"
        columns={COLUMNS}
        rows={reportQuery.data?.rows ?? []}
        pagination={reportQuery.data?.pagination}
        isLoading={reportQuery.isLoading}
        isFetching={reportQuery.isFetching}
        isError={reportQuery.isError}
        errorMessage={reportQuery.error ? extractAuthError(reportQuery.error).message : undefined}
        sortBy={filters.sortBy}
        sortOrder={filters.sortOrder}
        onSort={handleSort}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onRetry={() => void reportQuery.refetch()}
      />
    </div>
  );
}

export default function InvoiceReportPage() {
  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <InvoiceReportContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

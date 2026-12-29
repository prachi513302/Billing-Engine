'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  IndianRupee,
  TrendingUp,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { ExportDropdown } from '@/components/reports/ExportDropdown';
import { ReportFilters } from '@/components/reports/ReportFilters';
import { ReportHeader } from '@/components/reports/ReportHeader';
import { ReportTable, type ReportTableColumn } from '@/components/reports/ReportTable';
import { SalesChart } from '@/components/reports/SalesChart';
import { StatCard } from '@/components/reports/StatCard';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useReportBusinessOptions, useSalesReport } from '@/hooks/useReports';
import {
  formatReportCurrency,
  formatReportDate,
  formatReportStatus,
  getStatusBadgeClasses,
  type DatePreset,
  type ReportFilterParams,
  type SalesReportRow,
} from '@/types/report.types';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Billed Statuses' },
  { value: 'PAID', label: 'Paid' },
  { value: 'PARTIALLY_PAID', label: 'Partially Paid' },
  { value: 'UNPAID', label: 'Unpaid' },
  { value: 'ISSUED', label: 'Issued' },
  { value: 'OVERDUE', label: 'Overdue' },
];

const COLUMNS: ReportTableColumn<SalesReportRow>[] = [
  {
    key: 'invoiceNumber',
    label: 'Invoice #',
    sortKey: 'invoiceNumber',
    render: (r) => <span className="font-mono font-semibold text-[#2563EB]">{r.invoiceNumber}</span>,
  },
  {
    key: 'businessName',
    label: 'Business',
    sortKey: 'businessName',
    render: (r) => <span className="font-medium text-[#0F172A]">{r.businessName}</span>,
  },
  {
    key: 'customerName',
    label: 'Customer',
    sortKey: 'customerName',
    render: (r) => r.customerName ?? <span className="text-slate-400">Direct / Unlinked</span>,
  },
  {
    key: 'invoiceDate',
    label: 'Invoice Date',
    sortKey: 'invoiceDate',
    render: (r) => formatReportDate(r.invoiceDate),
  },
  {
    key: 'totalAmount',
    label: 'Invoiced Value',
    sortKey: 'totalAmount',
    align: 'right',
    render: (r) => <span className="font-semibold">{formatReportCurrency(r.totalAmount, r.currency)}</span>,
  },
  {
    key: 'paidAmount',
    label: 'Collected',
    sortKey: 'paidAmount',
    align: 'right',
    render: (r) => <span className="text-emerald-700 font-medium">{formatReportCurrency(r.paidAmount, r.currency)}</span>,
  },
  {
    key: 'outstandingAmount',
    label: 'Outstanding',
    sortKey: 'outstandingAmount',
    align: 'right',
    render: (r) => (
      <span className={r.outstandingAmount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}>
        {formatReportCurrency(r.outstandingAmount, r.currency)}
      </span>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    sortKey: 'status',
    render: (r) => (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(r.status)}`}
      >
        {formatReportStatus(r.status)}
      </span>
    ),
  },
];

function SalesReportContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [preset, setPreset] = useState<DatePreset>('all');
  const [filters, setFilters] = useState<ReportFilterParams>({
    page: 1,
    limit: 10,
    sortBy: 'invoiceDate',
    sortOrder: 'desc',
  });

  const businessesQuery = useReportBusinessOptions(isAuthorized);
  const reportQuery = useSalesReport(filters, isAuthorized);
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
        title="Sales Reports"
        description="Track sales generated across registered businesses using billed invoice data (cancelled and draft invoices excluded)."
        actions={<ExportDropdown reportType="sales" filters={filters} />}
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

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Total Sales"
          value={formatReportCurrency(summary?.totalSales ?? 0)}
          trend={summary?.salesGrowthPercentage}
          subtitle={`${summary?.invoiceCount ?? 0} invoices`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="blue"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Monthly Sales"
          value={formatReportCurrency(summary?.monthlySales ?? 0)}
          subtitle="Current UTC month"
          icon={<IndianRupee className="h-5 w-5" />}
          accent="indigo"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Daily Sales"
          value={formatReportCurrency(summary?.dailySales ?? 0)}
          subtitle="Today (UTC)"
          icon={<FileText className="h-5 w-5" />}
          accent="blue"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Collected Amount"
          value={formatReportCurrency(summary?.collectedAmount ?? 0)}
          subtitle="Payments applied"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Outstanding"
          value={formatReportCurrency(summary?.outstandingAmount ?? 0)}
          subtitle="Pending collection"
          icon={<Clock className="h-5 w-5" />}
          accent="amber"
          isLoading={reportQuery.isLoading}
        />
      </div>

      {/* Charts */}
      <SalesChart
        monthlyTrend={reportQuery.data?.monthlyTrend ?? []}
        salesByBusiness={reportQuery.data?.salesByBusiness ?? []}
        salesByCustomer={reportQuery.data?.salesByCustomer ?? []}
        salesByProduct={reportQuery.data?.salesByProduct ?? []}
        isLoading={reportQuery.isLoading}
      />

      {/* Data Table */}
      <ReportTable
        title="Sales Invoices Breakdown"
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

export default function SalesReportPage() {
  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <SalesReportContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

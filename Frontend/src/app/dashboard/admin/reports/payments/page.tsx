'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Percent,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { ExportDropdown } from '@/components/reports/ExportDropdown';
import { PaymentChart } from '@/components/reports/PaymentChart';
import { ReportFilters } from '@/components/reports/ReportFilters';
import { ReportHeader } from '@/components/reports/ReportHeader';
import { ReportTable, type ReportTableColumn } from '@/components/reports/ReportTable';
import { StatCard } from '@/components/reports/StatCard';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { usePaymentReport, useReportBusinessOptions } from '@/hooks/useReports';
import {
  formatReportCurrency,
  formatReportDate,
  formatReportStatus,
  getStatusBadgeClasses,
  type DatePreset,
  type PaymentReportRow,
  type ReportFilterParams,
} from '@/types/report.types';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'SUCCESS', label: 'Success' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'REFUNDED', label: 'Refunded' },
];

const COLUMNS: ReportTableColumn<PaymentReportRow>[] = [
  {
    key: 'transactionId',
    label: 'Transaction ID',
    sortKey: 'transactionId',
    render: (r) => <span className="font-mono font-semibold text-[#2563EB]">{r.transactionId}</span>,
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
    key: 'invoiceNumber',
    label: 'Invoice Number',
    sortKey: 'invoiceNumber',
    render: (r) =>
      r.invoiceNumber ? (
        <span className="font-mono text-xs text-slate-700">{r.invoiceNumber}</span>
      ) : (
        <span className="text-slate-400">—</span>
      ),
  },
  {
    key: 'paymentDate',
    label: 'Payment Date',
    sortKey: 'paymentDate',
    render: (r) => formatReportDate(r.paymentDate),
  },
  {
    key: 'paymentMethod',
    label: 'Payment Method',
    sortKey: 'paymentMethod',
    render: (r) => r.paymentMethod,
  },
  {
    key: 'transactionAmount',
    label: 'Transaction Amount',
    sortKey: 'transactionAmount',
    align: 'right',
    render: (r) => (
      <span className="font-semibold">{formatReportCurrency(r.transactionAmount, r.currency)}</span>
    ),
  },
  {
    key: 'paymentStatus',
    label: 'Payment Status',
    sortKey: 'paymentStatus',
    render: (r) => (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(r.paymentStatus)}`}
      >
        {formatReportStatus(r.paymentStatus)}
      </span>
    ),
  },
  {
    key: 'referenceId',
    label: 'Reference ID',
    render: (r) =>
      r.referenceId ? (
        <span className="font-mono text-xs text-slate-600">{r.referenceId}</span>
      ) : (
        <span className="text-slate-400">—</span>
      ),
  },
];

function PaymentReportContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [preset, setPreset] = useState<DatePreset>('all');
  const [filters, setFilters] = useState<ReportFilterParams>({
    page: 1,
    limit: 10,
    sortBy: 'paymentDate',
    sortOrder: 'desc',
  });

  const businessesQuery = useReportBusinessOptions(isAuthorized);
  const reportQuery = usePaymentReport(filters, isAuthorized);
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
        title="Payment Reports"
        description="Monitor all payment transactions, verified success rates, failed and pending attempts, and refund adjustments."
        actions={<ExportDropdown reportType="payments" filters={filters} />}
      />

      <ReportFilters
        filters={filters}
        preset={preset}
        businesses={businessesQuery.data ?? []}
        statusOptions={STATUS_OPTIONS}
        showPaymentMethod
        searchPlaceholder="Search transaction ID, reference, invoice #, or business..."
        onPresetChange={(nextPreset, startDate, endDate) => {
          setPreset(nextPreset);
          setFilters((prev) => ({ ...prev, startDate, endDate, page: 1 }));
        }}
        onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        onReset={() => {
          setPreset('all');
          setFilters({ page: 1, limit: 10, sortBy: 'paymentDate', sortOrder: 'desc' });
        }}
      />

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Transactions"
          value={summary?.totalTransactions ?? 0}
          subtitle={`${summary?.pendingPayments ?? 0} pending • ${summary?.failedPayments ?? 0} failed`}
          icon={<CreditCard className="h-5 w-5" />}
          accent="blue"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Successful Amount"
          value={formatReportCurrency(summary?.totalSuccessfulAmount ?? 0)}
          subtitle={`${summary?.successfulPayments ?? 0} verified payments`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Total Refund Amount"
          value={formatReportCurrency(summary?.totalRefundAmount ?? 0)}
          subtitle={`${summary?.refundedPayments ?? 0} refunded transactions`}
          icon={<RotateCcw className="h-5 w-5" />}
          accent="red"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Success Rate"
          value={`${summary?.paymentSuccessRate ?? 0}%`}
          subtitle="Verified / total transactions"
          icon={<Percent className="h-5 w-5" />}
          accent="indigo"
          isLoading={reportQuery.isLoading}
        />
      </div>

      {/* Status Counts Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Successful', value: summary?.successfulPayments ?? 0, icon: CheckCircle2, color: 'text-emerald-700' },
          { label: 'Pending', value: summary?.pendingPayments ?? 0, icon: Clock, color: 'text-amber-700' },
          { label: 'Failed', value: summary?.failedPayments ?? 0, icon: XCircle, color: 'text-red-700' },
          { label: 'Refunded', value: summary?.refundedPayments ?? 0, icon: RotateCcw, color: 'text-purple-700' },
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
      <PaymentChart
        monthlyTrend={reportQuery.data?.monthlyTrend ?? []}
        statusDistribution={reportQuery.data?.statusDistribution ?? []}
        methodDistribution={reportQuery.data?.methodDistribution ?? []}
        isLoading={reportQuery.isLoading}
      />

      {/* Table */}
      <ReportTable
        title="Payment Transactions"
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

export default function PaymentReportPage() {
  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <PaymentReportContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

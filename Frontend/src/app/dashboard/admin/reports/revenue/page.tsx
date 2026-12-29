'use client';

import React, { useState } from 'react';
import {
  Calendar,
  CreditCard,
  IndianRupee,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { ExportDropdown } from '@/components/reports/ExportDropdown';
import { ReportFilters } from '@/components/reports/ReportFilters';
import { ReportHeader } from '@/components/reports/ReportHeader';
import { ReportTable, type ReportTableColumn } from '@/components/reports/ReportTable';
import { RevenueChart } from '@/components/reports/RevenueChart';
import { StatCard } from '@/components/reports/StatCard';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useReportBusinessOptions, useRevenueReport } from '@/hooks/useReports';
import {
  formatReportCurrency,
  formatReportDate,
  formatReportStatus,
  type DatePreset,
  type ReportFilterParams,
  type RevenueReportRow,
} from '@/types/report.types';

const COLUMNS: ReportTableColumn<RevenueReportRow>[] = [
  {
    key: 'transactionId',
    label: 'Transaction ID',
    sortKey: 'transactionId',
    render: (r) => <span className="font-mono font-semibold text-[#2563EB]">{r.transactionId}</span>,
  },
  {
    key: 'businessName',
    label: 'Business',
    sortKey: 'businessName',
    render: (r) => <span className="font-medium text-[#0F172A]">{r.businessName}</span>,
  },
  {
    key: 'revenueSource',
    label: 'Source',
    render: (r) => (
      <span className="inline-flex items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
        {formatReportStatus(r.revenueSource)}
      </span>
    ),
  },
  {
    key: 'planName',
    label: 'Plan / Item',
    render: (r) => r.planName,
  },
  {
    key: 'paymentMethod',
    label: 'Payment Method',
    sortKey: 'paymentMethod',
    render: (r) => r.paymentMethod,
  },
  {
    key: 'paymentDate',
    label: 'Payment Date',
    sortKey: 'paymentDate',
    render: (r) => formatReportDate(r.paymentDate),
  },
  {
    key: 'amount',
    label: 'Amount',
    sortKey: 'amount',
    align: 'right',
    render: (r) => (
      <span className="font-semibold text-emerald-700">
        {formatReportCurrency(r.amount, r.currency)}
      </span>
    ),
  },
];

function RevenueReportContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [preset, setPreset] = useState<DatePreset>('all');
  const [filters, setFilters] = useState<ReportFilterParams>({
    page: 1,
    limit: 10,
    sortBy: 'paymentDate',
    sortOrder: 'desc',
  });

  const businessesQuery = useReportBusinessOptions(isAuthorized);
  const reportQuery = useRevenueReport(filters, isAuthorized);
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
        title="Revenue Reports"
        description="Actual collected revenue from verified successful payments only. Subscription revenue, invoice collections, and refunds are separated cleanly."
        actions={<ExportDropdown reportType="revenue" filters={filters} />}
      />

      <ReportFilters
        filters={filters}
        preset={preset}
        businesses={businessesQuery.data ?? []}
        showPaymentMethod
        searchPlaceholder="Search transaction ID, business, or plan..."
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Collected Revenue"
          value={formatReportCurrency(summary?.totalCollectedRevenue ?? 0)}
          trend={summary?.revenueGrowthPercentage}
          subtitle={`${summary?.transactionCount ?? 0} verified payments`}
          icon={<IndianRupee className="h-5 w-5" />}
          accent="emerald"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Monthly Revenue"
          value={formatReportCurrency(summary?.monthlyCollectedRevenue ?? 0)}
          subtitle="Current UTC month"
          icon={<Calendar className="h-5 w-5" />}
          accent="blue"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Daily Revenue"
          value={formatReportCurrency(summary?.dailyCollectedRevenue ?? 0)}
          subtitle="Today (UTC)"
          icon={<CreditCard className="h-5 w-5" />}
          accent="indigo"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Subscription Rev."
          value={formatReportCurrency(summary?.subscriptionRevenue ?? 0)}
          subtitle="Plan-linked payments"
          icon={<Layers className="h-5 w-5" />}
          accent="blue"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Refunds / Credits"
          value={formatReportCurrency(summary?.totalRefundAmount ?? 0)}
          subtitle={`Net: ${formatReportCurrency(summary?.netCollectedRevenue ?? 0)}`}
          icon={<RotateCcw className="h-5 w-5" />}
          accent="red"
          isLoading={reportQuery.isLoading}
        />
      </div>

      {/* Invoice Collections vs Subscription Revenue note */}
      {!reportQuery.isLoading && summary && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Invoice Collections (allocated):</strong>{' '}
            {formatReportCurrency(summary.invoiceCollections)}
          </span>
          <span>
            <strong>Subscription Revenue:</strong>{' '}
            {formatReportCurrency(summary.subscriptionRevenue)}
          </span>
          <span>
            <strong>Net Collected Revenue:</strong>{' '}
            {formatReportCurrency(summary.netCollectedRevenue)}
          </span>
        </div>
      )}

      {/* Charts */}
      <RevenueChart
        monthlyTrend={reportQuery.data?.monthlyTrend ?? []}
        revenueByBusiness={reportQuery.data?.revenueByBusiness ?? []}
        revenueByPaymentMethod={reportQuery.data?.revenueByPaymentMethod ?? []}
        isLoading={reportQuery.isLoading}
      />

      {/* Data Table */}
      <ReportTable
        title="Verified Successful Payments"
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

export default function RevenueReportPage() {
  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <RevenueReportContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

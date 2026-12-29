'use client';

import React, { useState } from 'react';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Repeat,
  Sparkles,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { ExportDropdown } from '@/components/reports/ExportDropdown';
import { ReportFilters } from '@/components/reports/ReportFilters';
import { ReportHeader } from '@/components/reports/ReportHeader';
import { ReportTable, type ReportTableColumn } from '@/components/reports/ReportTable';
import { StatCard } from '@/components/reports/StatCard';
import { SubscriptionChart } from '@/components/reports/SubscriptionChart';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useReportBusinessOptions, useSubscriptionReport } from '@/hooks/useReports';
import {
  formatReportCurrency,
  formatReportDate,
  formatReportStatus,
  getStatusBadgeClasses,
  type DatePreset,
  type ReportFilterParams,
  type SubscriptionReportRow,
} from '@/types/report.types';

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'TRIAL', label: 'Trial Active' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const COLUMNS: ReportTableColumn<SubscriptionReportRow>[] = [
  {
    key: 'customerName',
    label: 'Customer Name',
    sortKey: 'customerName',
    render: (r) =>
      r.customerName ? (
        <span className="font-medium text-[#0F172A]">{r.customerName}</span>
      ) : (
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          Business Tenant
        </span>
      ),
  },
  {
    key: 'customerEmail',
    label: 'Customer Email',
    sortKey: 'customerEmail',
    render: (r) => r.customerEmail ?? <span className="text-slate-400">—</span>,
  },
  {
    key: 'businessName',
    label: 'Business Name',
    sortKey: 'businessName',
    render: (r) => <span className="font-medium text-[#0F172A]">{r.businessName}</span>,
  },
  {
    key: 'subscriptionPlan',
    label: 'Subscription Plan',
    sortKey: 'subscriptionPlan',
    render: (r) => <span className="font-semibold text-[#2563EB]">{r.subscriptionPlan}</span>,
  },
  {
    key: 'startDate',
    label: 'Start Date',
    sortKey: 'startDate',
    render: (r) => formatReportDate(r.startDate),
  },
  {
    key: 'endDate',
    label: 'End Date',
    sortKey: 'endDate',
    render: (r) => formatReportDate(r.endDate),
  },
  {
    key: 'nextRenewalDate',
    label: 'Next Renewal Date',
    sortKey: 'nextRenewalDate',
    render: (r) => formatReportDate(r.nextRenewalDate),
  },
  {
    key: 'subscriptionAmount',
    label: 'Subscription Amount',
    sortKey: 'subscriptionAmount',
    align: 'right',
    render: (r) => (
      <span className="font-semibold">
        {formatReportCurrency(r.subscriptionAmount, r.currency)}
      </span>
    ),
  },
  {
    key: 'billingCycle',
    label: 'Billing Cycle',
    sortKey: 'billingCycle',
    render: (r) => formatReportStatus(r.billingCycle),
  },
  {
    key: 'subscriptionStatus',
    label: 'Subscription Status',
    sortKey: 'subscriptionStatus',
    render: (r) => (
      <span
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(r.subscriptionStatus)}`}
      >
        {formatReportStatus(r.subscriptionStatus)}
      </span>
    ),
  },
];

function SubscriptionReportContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [preset, setPreset] = useState<DatePreset>('all');
  const [filters, setFilters] = useState<ReportFilterParams>({
    page: 1,
    limit: 10,
    sortBy: 'startDate',
    sortOrder: 'desc',
    subscriptionScope: 'all',
  });

  const businessesQuery = useReportBusinessOptions(isAuthorized);
  const reportQuery = useSubscriptionReport(filters, isAuthorized);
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
        title="Subscription Reports"
        description="Track customer and business tenant subscriptions, active trials, upcoming renewals, cancellations, and plan distribution."
        actions={<ExportDropdown reportType="subscriptions" filters={filters} />}
      />

      <ReportFilters
        filters={filters}
        preset={preset}
        businesses={businessesQuery.data ?? []}
        statusOptions={STATUS_OPTIONS}
        showSubscriptionScope
        searchPlaceholder="Search customer, email, business, or plan..."
        onPresetChange={(nextPreset, startDate, endDate) => {
          setPreset(nextPreset);
          setFilters((prev) => ({ ...prev, startDate, endDate, page: 1 }));
        }}
        onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        onReset={() => {
          setPreset('all');
          setFilters({
            page: 1,
            limit: 10,
            sortBy: 'startDate',
            sortOrder: 'desc',
            subscriptionScope: 'all',
          });
        }}
      />

      {/* Primary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Total Subscriptions"
          value={summary?.totalSubscriptions ?? 0}
          trend={summary?.subscriptionGrowthPercentage}
          subtitle={`${summary?.customerSubscriptions ?? 0} customer • ${summary?.businessSubscriptions ?? 0} business`}
          icon={<Repeat className="h-5 w-5" />}
          accent="blue"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Active Subscriptions"
          value={summary?.activeSubscriptions ?? 0}
          subtitle={`${summary?.pendingSubscriptions ?? 0} pending`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Trial Subscriptions"
          value={summary?.trialSubscriptions ?? 0}
          subtitle="Active trial window"
          icon={<Sparkles className="h-5 w-5" />}
          accent="indigo"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Upcoming Renewals"
          value={summary?.upcomingRenewals ?? 0}
          subtitle={`${summary?.monthlyRenewals ?? 0} due this month`}
          icon={<CalendarClock className="h-5 w-5" />}
          accent="amber"
          isLoading={reportQuery.isLoading}
        />
        <StatCard
          label="Expired / Cancelled"
          value={(summary?.expiredSubscriptions ?? 0) + (summary?.cancelledSubscriptions ?? 0)}
          subtitle={`${summary?.expiredSubscriptions ?? 0} expired • ${summary?.cancelledSubscriptions ?? 0} cancelled`}
          icon={<Ban className="h-5 w-5" />}
          accent="red"
          isLoading={reportQuery.isLoading}
        />
      </div>

      {/* Scope Distinction Strip */}
      {!reportQuery.isLoading && summary && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
            <strong>Customer Subscriptions:</strong> {summary.customerSubscriptions}
          </span>
          <span>
            <strong>Business Tenant Subscriptions:</strong> {summary.businessSubscriptions}
          </span>
          <span>
            <strong>Monthly Renewals:</strong> {summary.monthlyRenewals}
          </span>
        </div>
      )}

      {/* Charts */}
      <SubscriptionChart
        growthTrend={reportQuery.data?.growthTrend ?? []}
        statusDistribution={reportQuery.data?.statusDistribution ?? []}
        planDistribution={reportQuery.data?.planDistribution ?? []}
        isLoading={reportQuery.isLoading}
      />

      {/* Table */}
      <ReportTable
        title="Subscription Details"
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

export default function SubscriptionReportPage() {
  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <SubscriptionReportContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

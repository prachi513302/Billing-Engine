'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { SubscriptionNavTabs } from '@/components/subscriptions/SubscriptionNavTabs';
import { RenewalStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import {
  SUBSCRIPTION_QUERY_KEYS,
  useRenewals,
  useUpdateAutoRenew,
} from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { RenewalRange } from '@/types/subscription.types';
import {
  formatBillingCycleLabel,
  formatMoney,
  formatSubscriptionDate,
} from '@/types/subscription.types';

function RenewalsContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [range, setRange] = useState<RenewalRange>('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [autoRenew, setAutoRenew] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const renewalsQuery = useRenewals(
    {
      page,
      limit: 10,
      range,
      startDate: range === 'custom' && startDate ? startDate : undefined,
      endDate: range === 'custom' && endDate ? endDate : undefined,
      autoRenew,
      search: search.trim() || undefined,
    },
    isAuthorized,
  );

  const autoRenewMutation = useUpdateAutoRenew();

  const handleToggleAutoRenew = async (id: string, current: boolean, subNumber: string) => {
    setTogglingId(id);
    try {
      await autoRenewMutation.mutateAsync({ id, autoRenew: !current });
      setToast(`Auto-renewal turned ${!current ? 'ON' : 'OFF'} for ${subNumber}.`);
      window.setTimeout(() => setToast(null), 4000);
    } finally {
      setTogglingId(null);
    }
  };

  const summary = renewalsQuery.data?.summary;
  const renewals = renewalsQuery.data?.renewals ?? [];
  const pagination = renewalsQuery.data?.pagination;

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Renewal Management</h2>
        <p className="mt-1 text-sm text-slate-600">
          Track upcoming subscription renewals, projected renewal revenue, and auto-renew status.
        </p>
      </div>

      <SubscriptionNavTabs />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Upcoming Renewals"
          value={summary ? summary.totalUpcoming.toLocaleString('en-IN') : '0'}
          description="Within selected date window"
          icon={<CalendarClock className="h-5 w-5" />}
          tone="blue"
          isLoading={renewalsQuery.isLoading}
        />
        <StatCard
          title="Auto-Renew Enabled"
          value={summary ? summary.autoRenewEnabled.toLocaleString('en-IN') : '0'}
          description="Configured for automatic renewal"
          icon={<RefreshCw className="h-5 w-5" />}
          tone="green"
          isLoading={renewalsQuery.isLoading}
        />
        <StatCard
          title="Manual Renewal"
          value={summary ? summary.autoRenewDisabled.toLocaleString('en-IN') : '0'}
          description="Auto-renew currently turned off"
          icon={<CalendarClock className="h-5 w-5" />}
          tone="orange"
          isLoading={renewalsQuery.isLoading}
        />
        <StatCard
          title="Projected Renewal Revenue"
          value={summary ? formatMoney(summary.projectedRevenue, summary.currency) : '₹0'}
          description="Estimated total for window"
          icon={<RefreshCw className="h-5 w-5" />}
          tone="blue"
          isLoading={renewalsQuery.isLoading}
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: '7d', label: 'Next 7 Days' },
                { value: '15d', label: 'Next 15 Days' },
                { value: '30d', label: 'Next 30 Days' },
                { value: 'custom', label: 'Custom Date Range' },
              ] as Array<{ value: RenewalRange; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setRange(opt.value);
                  setPage(1);
                }}
                className={
                  range === opt.value
                    ? 'h-9 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-[#FFFFFF]'
                    : 'h-9 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-[#000000] hover:bg-slate-100'
                }
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search renewals by subscription, business, customer, or plan..."
                className="h-10 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm text-[#000000]"
              />
            </div>

            <select
              value={autoRenew}
              onChange={(e) => {
                setAutoRenew(e.target.value as 'ALL' | 'true' | 'false');
                setPage(1);
              }}
              aria-label="Filter by auto-renewal"
              className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
            >
              <option value="ALL">All Auto-Renew States</option>
              <option value="true">Auto-Renew ON</option>
              <option value="false">Auto-Renew OFF</option>
            </select>

            {range === 'custom' && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Renewal start date"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-xs"
                />
                <span className="text-xs text-slate-500">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Renewal end date"
                  className="h-10 rounded-xl border border-slate-200 px-3 text-xs"
                />
              </div>
            )}
          </div>
        </div>

        {renewalsQuery.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : renewalsQuery.isError ? (
          <div className="m-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{extractAuthError(renewalsQuery.error).message}</span>
          </div>
        ) : renewals.length === 0 ? (
          <div className="py-14 text-center space-y-1">
            <CalendarClock className="h-8 w-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-[#000000]">No upcoming renewals found</p>
            <p className="text-xs text-slate-600">
              Try expanding the date range or adjusting your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Renewal Date</th>
                  <th className="px-4 py-3">Subscription ID</th>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Current Plan</th>
                  <th className="px-4 py-3">Renewal Amount</th>
                  <th className="px-4 py-3">Auto-Renew</th>
                  <th className="px-4 py-3">Renewal Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {renewals.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                      <p className="font-semibold text-[#000000]">
                        {formatSubscriptionDate(r.upcomingRenewalDate)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {r.daysUntilRenewal === 0
                          ? 'Due today'
                          : r.daysUntilRenewal > 0
                            ? `In ${r.daysUntilRenewal} day${r.daysUntilRenewal === 1 ? '' : 's'}`
                            : `${Math.abs(r.daysUntilRenewal)} day(s) overdue`}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#2563EB]">
                      <Link href={`/dashboard/admin/subscriptions/${r.id}`} className="hover:underline">
                        {r.subscriptionNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#000000]">{r.businessName}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {r.customerName || 'Business Account'}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="font-semibold text-[#000000]">{r.planName}</span>{' '}
                      <span className="text-slate-500">({formatBillingCycleLabel(r.billingCycle)})</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-bold tabular-nums text-[#000000]">
                      {formatMoney(r.renewalAmount, r.currency)}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        disabled={togglingId === r.id}
                        onClick={() => handleToggleAutoRenew(r.id, r.autoRenew, r.subscriptionNumber)}
                        className={
                          r.autoRenew
                            ? 'inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100'
                            : 'inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-200'
                        }
                      >
                        {togglingId === r.id && <Loader2 className="h-3 w-3 animate-spin" />}
                        {r.autoRenew ? 'ON' : 'OFF'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <RenewalStatusBadge status={r.renewalStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/dashboard/admin/subscriptions/${r.id}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                        title="View Details"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 text-xs">
            <span className="text-slate-600">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 font-semibold disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function SubscriptionRenewalsPage() {
  const queryClient = useQueryClient();
  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <RenewalsContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { SubscriptionNavTabs } from '@/components/subscriptions/SubscriptionNavTabs';
import {
  ChangeStatusBadge,
  ChangeTypeBadge,
} from '@/components/subscriptions/SubscriptionStatusBadge';
import {
  SUBSCRIPTION_QUERY_KEYS,
  useGlobalSubscriptionChanges,
} from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type {
  SubscriptionChangeStatus,
  SubscriptionChangeType,
} from '@/types/subscription.types';
import {
  formatBillingCycleLabel,
  formatMoney,
  formatSubscriptionDate,
} from '@/types/subscription.types';

function ChangesContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [changeType, setChangeType] = useState<'ALL' | SubscriptionChangeType>('ALL');
  const [status, setStatus] = useState<'ALL' | SubscriptionChangeStatus>('ALL');
  const [search, setSearch] = useState('');

  const changesQuery = useGlobalSubscriptionChanges(
    {
      page,
      limit: 10,
      changeType,
      status,
      search: search.trim() || undefined,
    },
    isAuthorized,
  );

  const items = changesQuery.data?.changes ?? [];
  const pagination = changesQuery.data?.pagination;
  const hasFilters = Boolean(search.trim() || changeType !== 'ALL' || status !== 'ALL');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
          Upgrades & Downgrades
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Review applied and scheduled plan upgrades and downgrades across all subscriptions.
        </p>
      </div>

      <SubscriptionNavTabs />

      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-2.5 border-b border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by subscription ID, business, or plan name..."
              className="h-10 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm text-[#000000]"
            />
          </div>

          <select
            value={changeType}
            onChange={(e) => {
              setChangeType(e.target.value as 'ALL' | SubscriptionChangeType);
              setPage(1);
            }}
            aria-label="Filter by change type"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
          >
            <option value="ALL">All Types</option>
            <option value="UPGRADE">Upgrades</option>
            <option value="DOWNGRADE">Downgrades</option>
            <option value="SWITCH">Switches</option>
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'ALL' | SubscriptionChangeStatus);
              setPage(1);
            }}
            aria-label="Filter by change status"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Scheduled</option>
            <option value="APPLIED">Applied</option>
            <option value="AWAITING_PAYMENT">Waiting for payment</option>
            <option value="NEEDS_RECONCILIATION">Needs review</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setChangeType('ALL');
                setStatus('ALL');
                setPage(1);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {changesQuery.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : changesQuery.isError ? (
          <div className="m-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{extractAuthError(changesQuery.error).message}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center space-y-1">
            <ArrowLeftRight className="h-8 w-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-[#000000]">No plan changes recorded</p>
            <p className="text-xs text-slate-600">
              Upgrade or downgrade an active subscription from the overview or details page.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-4 py-3">Subscription</th>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Plan Change</th>
                  <th className="px-4 py-3">Price Difference</th>
                  <th className="px-4 py-3">Effective</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Requested By</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((ch) => (
                  <tr key={ch.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <ChangeTypeBadge type={ch.changeType} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#2563EB]">
                      <Link
                        href={`/dashboard/admin/subscriptions/${ch.subscriptionId}`}
                        className="hover:underline"
                      >
                        {ch.subscriptionNumber || ch.subscriptionId.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#000000]">
                      {ch.businessName}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-semibold text-[#000000]">
                        {ch.fromPlanName} &rarr; {ch.toPlanName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatBillingCycleLabel(ch.fromBillingCycle)} &rarr;{' '}
                        {formatBillingCycleLabel(ch.toBillingCycle)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-bold tabular-nums">
                      <span
                        className={ch.priceDifference >= 0 ? 'text-emerald-700' : 'text-amber-700'}
                      >
                        {ch.priceDifference >= 0 ? '+' : ''}
                        {formatMoney(ch.priceDifference, ch.currency)}
                      </span>
                      <p className="text-[11px] font-normal text-slate-500">
                        {formatMoney(ch.previousAmount, ch.currency)} &rarr;{' '}
                        {formatMoney(ch.newAmount, ch.currency)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-[#000000]">
                        {formatSubscriptionDate(ch.effectiveDate)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {ch.effectiveMode === 'IMMEDIATE' ? 'Immediate' : 'Next Billing Cycle'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <ChangeStatusBadge status={ch.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {ch.requestedByEmail || 'System'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/dashboard/admin/subscriptions/${ch.subscriptionId}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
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

export default function SubscriptionChangesPage() {
  const queryClient = useQueryClient();
  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <ChangesContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { SubscriptionNavTabs } from '@/components/subscriptions/SubscriptionNavTabs';
import { CancellationStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import {
  SUBSCRIPTION_QUERY_KEYS,
  useSubscriptionCancellations,
} from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { CancellationStatus, CancellationType } from '@/types/subscription.types';
import { formatSubscriptionDate } from '@/types/subscription.types';

function CancellationsContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'ALL' | CancellationStatus>('ALL');
  const [cancellationType, setCancellationType] = useState<'ALL' | CancellationType>('ALL');
  const [search, setSearch] = useState('');

  const cancellationsQuery = useSubscriptionCancellations(
    {
      page,
      limit: 10,
      status,
      cancellationType,
      search: search.trim() || undefined,
    },
    isAuthorized,
  );

  const items = cancellationsQuery.data?.cancellations ?? [];
  const pagination = cancellationsQuery.data?.pagination;
  const hasFilters = Boolean(search.trim() || status !== 'ALL' || cancellationType !== 'ALL');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
          Cancellation Management
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Track immediate and scheduled end-of-period cancellation requests while retaining full historical records.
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
              placeholder="Search by subscription ID, business, customer, or reason..."
              className="h-10 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm text-[#000000]"
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'ALL' | CancellationStatus);
              setPage(1);
            }}
            aria-label="Filter by cancellation status"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
          >
            <option value="ALL">All Statuses</option>
            <option value="REQUESTED">Requested</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="WITHDRAWN">Withdrawn</option>
          </select>

          <select
            value={cancellationType}
            onChange={(e) => {
              setCancellationType(e.target.value as 'ALL' | CancellationType);
              setPage(1);
            }}
            aria-label="Filter by cancellation type"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
          >
            <option value="ALL">All Types</option>
            <option value="IMMEDIATE">Immediate</option>
            <option value="END_OF_PERIOD">End of Period</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatus('ALL');
                setCancellationType('ALL');
                setPage(1);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {cancellationsQuery.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : cancellationsQuery.isError ? (
          <div className="m-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{extractAuthError(cancellationsQuery.error).message}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center space-y-1">
            <Ban className="h-8 w-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-[#000000]">No cancellation records found</p>
            <p className="text-xs text-slate-600">
              Any immediate or scheduled subscription cancellations will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Subscription ID</th>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Current Plan</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Requested Date</th>
                  <th className="px-4 py-3">Effective Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#2563EB]">
                      <Link
                        href={`/dashboard/admin/subscriptions/${c.subscriptionId}`}
                        className="hover:underline"
                      >
                        {c.subscriptionNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#000000]">
                      {c.businessName}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {c.customerName || 'Business Account'}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#000000]">
                      {c.planName}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#000000] max-w-xs">
                      <p className="line-clamp-2">{c.reason}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {c.cancellationType === 'IMMEDIATE' ? 'Immediate' : 'End of Period'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                      {formatSubscriptionDate(c.requestedDate)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#000000] whitespace-nowrap">
                      {formatSubscriptionDate(c.effectiveDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <CancellationStatusBadge status={c.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/dashboard/admin/subscriptions/${c.subscriptionId}`}
                        title="View Subscription Details"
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

export default function SubscriptionCancellationsPage() {
  const queryClient = useQueryClient();
  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <CancellationsContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

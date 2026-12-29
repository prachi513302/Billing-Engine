'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  History,
  RotateCcw,
  Search,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { SubscriptionNavTabs } from '@/components/subscriptions/SubscriptionNavTabs';
import { HistoryEventBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import {
  SUBSCRIPTION_QUERY_KEYS,
  useGlobalSubscriptionHistory,
} from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { SubscriptionHistoryEventType } from '@/types/subscription.types';
import { formatSubscriptionDateTime } from '@/types/subscription.types';

function JsonSummary({ data }: { data: Record<string, unknown> | null }) {
  if (!data || Object.keys(data).length === 0) {
    return <span className="text-slate-400">—</span>;
  }
  return (
    <div className="space-y-0.5 text-[11px] font-mono text-slate-700 max-w-xs break-words">
      {Object.entries(data)
        .slice(0, 4)
        .map(([k, v]) => (
          <p key={k}>
            <span className="text-slate-500">{k}:</span> {String(v)}
          </p>
        ))}
    </div>
  );
}

function HistoryContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState<'ALL' | SubscriptionHistoryEventType>('ALL');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const historyQuery = useGlobalSubscriptionHistory(
    {
      page,
      limit: 15,
      eventType,
      search: search.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
    isAuthorized,
  );

  const items = historyQuery.data?.history ?? [];
  const pagination = historyQuery.data?.pagination;
  const hasFilters = Boolean(search.trim() || eventType !== 'ALL' || startDate || endDate);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Subscription History</h2>
        <p className="mt-1 text-sm text-slate-600">
          Complete audit trail of creations, activations, renewals, upgrades, downgrades, expirations, and cancellations.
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
              placeholder="Search by subscription ID, business, actor email, or description..."
              className="h-10 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm text-[#000000]"
            />
          </div>

          <select
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value as 'ALL' | SubscriptionHistoryEventType);
              setPage(1);
            }}
            aria-label="Filter by event type"
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-[#000000]"
          >
            <option value="ALL">All Events</option>
            <option value="CREATED">Created</option>
            <option value="ACTIVATED">Activated</option>
            <option value="RENEWED">Renewed</option>
            <option value="UPGRADED">Upgraded</option>
            <option value="DOWNGRADED">Downgraded</option>
            <option value="CANCELLATION_REQUESTED">Cancellation Requested</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="EXPIRED">Expired</option>
            <option value="AUTO_RENEW_UPDATED">Auto-Renew Updated</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs"
          />

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setEventType('ALL');
                setStartDate('');
                setEndDate('');
                setPage(1);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {historyQuery.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : historyQuery.isError ? (
          <div className="m-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{extractAuthError(historyQuery.error).message}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center space-y-1">
            <History className="h-8 w-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-[#000000]">No history events found</p>
            <p className="text-xs text-slate-600">
              Lifecycle changes across subscriptions will be logged here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-4 py-3">Subscription</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Previous Values</th>
                  <th className="px-4 py-3">New Values</th>
                  <th className="px-4 py-3">Performed By</th>
                  <th className="px-5 py-3">Event Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 align-top">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <HistoryEventBadge eventType={item.eventType} />
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <Link
                        href={`/dashboard/admin/subscriptions/${item.subscriptionId}`}
                        className="font-mono font-semibold text-[#2563EB] hover:underline block"
                      >
                        {item.subscriptionNumber || item.subscriptionId.slice(0, 8)}
                      </Link>
                      <span className="text-slate-600">{item.businessName}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#000000] max-w-xs">
                      {item.description}
                    </td>
                    <td className="px-4 py-3.5">
                      <JsonSummary data={item.previousValues} />
                    </td>
                    <td className="px-4 py-3.5">
                      <JsonSummary data={item.newValues} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                      {item.performedByEmail || 'System'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                      {formatSubscriptionDateTime(item.eventDate)}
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

export default function SubscriptionHistoryPage() {
  const queryClient = useQueryClient();
  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <HistoryContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  Eye,
  Repeat,
} from 'lucide-react';
import type { PaginationMeta, SubscriptionSummary } from '@/types/subscription.types';
import {
  formatBillingCycleLabel,
  formatMoney,
  formatSubscriptionDate,
} from '@/types/subscription.types';
import { SubscriptionStatusBadge } from './SubscriptionStatusBadge';

export interface SubscriptionTableProps {
  subscriptions: SubscriptionSummary[];
  pagination?: PaginationMeta;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onUpgrade?: (sub: SubscriptionSummary) => void;
  onDowngrade?: (sub: SubscriptionSummary) => void;
  onCancel?: (sub: SubscriptionSummary) => void;
}

export function SubscriptionTable({
  subscriptions,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  emptyTitle = 'No subscriptions found',
  emptyDescription = 'Create a subscription or adjust your search and filter criteria.',
  onRetry,
  onPageChange,
  onUpgrade,
  onDowngrade,
  onCancel,
}: SubscriptionTableProps) {
  const page = pagination?.page ?? 1;
  const totalPages = pagination?.totalPages ?? 1;
  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? 10;
  const startIndex = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  if (isLoading) {
    return (
      <div className="p-5 sm:p-6 space-y-3">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="h-12 w-full rounded-xl bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="m-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{errorMessage || 'Failed to load subscriptions.'}</span>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <div className="px-6 py-14 text-center space-y-2">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Repeat className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-[#000000]">{emptyTitle}</p>
        <p className="text-xs text-slate-600">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className={isFetching ? 'opacity-75 transition-opacity' : 'transition-opacity'}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1160px] text-left text-sm">
          <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-y border-slate-100">
            <tr>
              <th className="px-5 py-3">Subscription ID</th>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Billing Cycle</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Start Date</th>
              <th className="px-4 py-3">Next Billing</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subscriptions.map((sub) => (
              <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-5 py-3.5">
                  <Link
                    href={`/dashboard/admin/subscriptions/${sub.id}`}
                    className="font-mono text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                  >
                    {sub.subscriptionNumber}
                  </Link>
                  <div className="flex items-center gap-1 mt-0.5">
                    {sub.hasPendingChange && (
                      <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                        Change Scheduled
                      </span>
                    )}
                    {sub.hasActiveCancellation && (
                      <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700">
                        Cancel Scheduled
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-xs font-semibold text-[#000000]">{sub.businessName}</p>
                  <p className="text-[11px] text-slate-600">{sub.businessEmail}</p>
                </td>
                <td className="px-4 py-3.5">
                  {sub.customerName ? (
                    <>
                      <p className="text-xs font-medium text-[#000000]">{sub.customerName}</p>
                      <p className="text-[11px] text-slate-600">{sub.customerEmail}</p>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500">Business Account</span>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <span className="text-xs font-semibold text-[#000000]">{sub.planDisplayName}</span>
                </td>
                <td className="px-4 py-3.5 text-xs text-[#000000]">
                  {formatBillingCycleLabel(sub.billingCycle)}
                </td>
                <td className="px-4 py-3.5 text-xs font-bold text-[#000000] tabular-nums whitespace-nowrap">
                  {formatMoney(sub.amount, sub.currency)}
                </td>
                <td className="px-4 py-3.5 text-xs text-[#000000] whitespace-nowrap">
                  {formatSubscriptionDate(sub.startDate)}
                </td>
                <td className="px-4 py-3.5 text-xs text-[#000000] whitespace-nowrap">
                  {formatSubscriptionDate(sub.nextBillingDate ?? sub.endDate)}
                </td>
                <td className="px-4 py-3.5">
                  <SubscriptionStatusBadge status={sub.status} />
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <Link
                      href={`/dashboard/admin/subscriptions/${sub.id}`}
                      title="View Details"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-[#2563EB]"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    {sub.status === 'ACTIVE' && onUpgrade && (
                      <button
                        type="button"
                        onClick={() => onUpgrade(sub)}
                        title="Upgrade Plan"
                        disabled={sub.hasPendingChange}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
                      >
                        <ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {sub.status === 'ACTIVE' && onDowngrade && (
                      <button
                        type="button"
                        onClick={() => onDowngrade(sub)}
                        title="Downgrade Plan"
                        disabled={sub.hasPendingChange}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 disabled:opacity-40"
                      >
                        <ArrowDownCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {sub.status !== 'CANCELLED' && !sub.hasActiveCancellation && onCancel && (
                      <button
                        type="button"
                        onClick={() => onCancel(sub)}
                        title="Cancel Subscription"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      >
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5">
        <p className="text-xs text-slate-600">
          Showing <span className="font-semibold text-[#000000]">{startIndex}</span> to{' '}
          <span className="font-semibold text-[#000000]">{endIndex}</span> of{' '}
          <span className="font-semibold text-[#000000]">{total}</span> subscriptions
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </button>
          <span className="text-xs font-semibold text-[#000000] px-1">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-3 text-xs font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-50"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

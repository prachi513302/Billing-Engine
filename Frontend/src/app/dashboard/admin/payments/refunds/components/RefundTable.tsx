'use client';

import React from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Inbox,
} from 'lucide-react';
import {
  formatRefundCurrency,
  formatRefundDateTime,
  formatRefundStatusLabel,
  getRefundStatusBadgeClass,
  type RefundListItem,
  type RefundPagination,
} from '../types/refund.types';

export interface RefundTableProps {
  refunds: RefundListItem[];
  pagination?: RefundPagination;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  onPageChange: (page: number) => void;
  onViewDetails: (id: string) => void;
  onRetry: () => void;
}

export function RefundTable({
  refunds,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onPageChange,
  onViewDetails,
  onRetry,
}: RefundTableProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <h3 className="text-sm font-bold text-[#0F172A]">All Refunds</h3>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {isFetching && !isLoading && (
            <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 font-medium text-[#2563EB]">
              Updating...
            </span>
          )}
          {pagination && <span>{pagination.total.toLocaleString('en-IN')} records</span>}
        </div>
      </div>

      {isError ? (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-6 text-sm text-red-700 bg-red-50/70"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMessage || 'Failed to load refund requests.'}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="w-fit rounded-lg border border-red-200 bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Refund ID
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Transaction ID
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Business Name
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Subscription Plan
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Original Amount
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Requested Refund
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Request Date
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Refund Status
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-[#FFFFFF]">
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 9 }).map((__, j) => (
                      <td key={j} className="px-4 py-3.5">
                        <div className="h-4 w-20 animate-pulse rounded bg-slate-200/80" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : refunds.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-slate-500">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Inbox className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-semibold text-slate-700">No refund requests</p>
                      <p className="text-xs text-slate-500">
                        No business subscription refund requests match the selected filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                refunds.map((ref) => (
                  <tr key={ref.id} className="transition-colors hover:bg-[#EFF6FF]/35">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-[#2563EB]">
                      {ref.refundNumber}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                      {ref.transactionId}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#0F172A]">
                      {ref.businessName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                        {ref.planName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-600">
                      {formatRefundCurrency(ref.originalAmount, ref.currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums font-semibold text-[#0F172A]">
                      {formatRefundCurrency(ref.requestedAmount, ref.currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatRefundDateTime(ref.requestDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRefundStatusBadgeClass(ref.status)}`}
                      >
                        {formatRefundStatusLabel(ref.status)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onViewDetails(ref.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.totalPages > 1 && !isError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600 sm:px-5">
          <span>
            Page <strong className="text-[#0F172A]">{pagination.page}</strong> of{' '}
            <strong className="text-[#0F172A]">{pagination.totalPages}</strong> (
            {pagination.total.toLocaleString('en-IN')} total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 font-semibold text-slate-700 hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages || isLoading}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-[#FFFFFF] px-2.5 font-semibold text-slate-700 hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:opacity-45"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

'use client';

import React from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Inbox,
} from 'lucide-react';
import type { SortOrder, TransactionSortBy } from './TransactionFilters';

export type PaymentStatus = 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';

export interface TransactionRow {
  id: string;
  transactionId: string;
  businessId: string;
  businessName: string;
  businessEmail: string;
  subscriptionId: string | null;
  subscriptionNumber: string | null;
  planName: string;
  amount: number;
  refundedAmount: number;
  netAmount: number;
  refundType: 'NONE' | 'PARTIAL' | 'FULL';
  currency: string;
  paymentMethod: string;
  transactionDate: string;
  status: PaymentStatus;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TransactionTableProps {
  transactions: TransactionRow[];
  pagination?: PaginationInfo;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  sortBy: TransactionSortBy;
  sortOrder: SortOrder;
  onSort: (col: TransactionSortBy) => void;
  onPageChange: (page: number) => void;
  onViewDetails: (id: string) => void;
  onRetry: () => void;
}

export function getPaymentStatusBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case 'SUCCESS':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'PENDING':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'FAILED':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'REFUNDED':
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function formatMoney(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SortIcon({
  active,
  order,
}: {
  active: boolean;
  order: SortOrder;
}) {
  if (!active) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />;
  return order === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
  );
}

export function TransactionTable({
  transactions,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  sortBy,
  sortOrder,
  onSort,
  onPageChange,
  onViewDetails,
  onRetry,
}: TransactionTableProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <h3 className="text-sm font-bold text-[#0F172A]">Subscription Transactions</h3>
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
            <span>{errorMessage || 'Failed to load transactions.'}</span>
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
                  Transaction ID
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Business Name
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Business Email
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Subscription Plan
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <button
                    type="button"
                    onClick={() => onSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-[#2563EB]"
                  >
                    <span>Amount</span>
                    <SortIcon active={sortBy === 'amount'} order={sortOrder} />
                  </button>
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Payment Method
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <button
                    type="button"
                    onClick={() => onSort('date')}
                    className="inline-flex items-center gap-1 hover:text-[#2563EB]"
                  >
                    <span>Transaction Date</span>
                    <SortIcon active={sortBy === 'date'} order={sortOrder} />
                  </button>
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  Payment Status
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
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-slate-500">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Inbox className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p className="text-sm font-semibold text-slate-700">No transactions found</p>
                      <p className="text-xs text-slate-500">
                        No business subscription transactions match the selected filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="transition-colors hover:bg-[#EFF6FF]/35">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-[#2563EB]">
                      {tx.transactionId}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#0F172A]">
                      {tx.businessName}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {tx.businessEmail}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                        {tx.planName}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      <span className="font-semibold text-[#0F172A]">
                        {formatMoney(tx.amount, tx.currency)}
                      </span>
                      {tx.refundType === 'PARTIAL' && (
                        <span className="block text-[11px] font-medium text-amber-700">
                          Refunded: {formatMoney(tx.refundedAmount, tx.currency)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {tx.paymentMethod}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatDateTime(tx.transactionDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getPaymentStatusBadgeClass(tx.status)}`}
                      >
                        {tx.status.charAt(0) + tx.status.slice(1).toLowerCase()}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onViewDetails(tx.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#2563EB] transition-colors hover:bg-[#EFF6FF]"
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

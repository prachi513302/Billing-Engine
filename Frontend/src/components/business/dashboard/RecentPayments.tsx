'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CreditCard } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type { PaymentStatus, RecentPaymentItem } from '@/types/business/dashboard.types';
import { formatCurrency, formatShortDate } from '@/utils/business/format';

export interface RecentPaymentsProps {
  payments: RecentPaymentItem[];
  defaultCurrency: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  SUCCESS: {
    label: 'Success',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  PENDING: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  FAILED: {
    label: 'Failed',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-500',
  },
  REFUNDED: {
    label: 'Refunded',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-500',
  },
};

export function RecentPayments({
  payments,
  defaultCurrency,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: RecentPaymentsProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 sm:px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
            <CreditCard className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#000000]">Recent Payments</h2>
            <p className="text-xs text-slate-500">Latest payment transactions recorded</p>
          </div>
        </div>
        <Link
          href="/dashboard/business/payments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors w-fit"
        >
          <span>View All</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div className="p-5 sm:p-6 space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-10 w-full rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="m-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMessage || 'Failed to load recent payments.'}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-red-200 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              Retry
            </button>
          )}
        </div>
      ) : payments.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-[#000000]">No payments recorded yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Payment transactions for your business will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Transaction ID</th>
                <th className="px-4 py-3">Plan / Description</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((pay) => {
                const meta = PAYMENT_STATUS_META[pay.status] ?? PAYMENT_STATUS_META.PENDING;
                const currency = pay.currency || defaultCurrency;
                return (
                  <tr key={pay.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#000000] whitespace-nowrap">
                      {pay.transactionId}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {pay.planName}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {pay.paymentMethod ? pay.paymentMethod.replaceAll('_', ' ') : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {formatShortDate(pay.paymentDate)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#000000] tabular-nums whitespace-nowrap">
                      {formatCurrency(pay.amount, currency)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                          meta.badgeClass,
                        )}
                      >
                        <span
                          className={cn('h-1.5 w-1.5 rounded-full', meta.dotClass)}
                          aria-hidden="true"
                        />
                        {meta.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

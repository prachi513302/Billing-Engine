'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Repeat,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type {
  BusinessSubscriptionInfo,
  SubscriptionStatus,
} from '@/types/business/dashboard.types';
import { formatCurrency, formatShortDate } from '@/utils/business/format';

export interface SubscriptionCardProps {
  subscription: BusinessSubscriptionInfo | null | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const STATUS_STYLES: Record<
  SubscriptionStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  ACTIVE: {
    label: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  PENDING: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  EXPIRED: {
    label: 'Expired',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-500',
  },
};

export function SubscriptionCard({
  subscription,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: SubscriptionCardProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 sm:px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
            <Crown className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#000000]">Subscription Information</h2>
            <p className="text-xs text-slate-500">Your current BillSphere workspace plan</p>
          </div>
        </div>

        <Link
          href="/dashboard/business/checkout"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] transition-colors shadow-sm w-fit"
        >
          <span>Buy or Renew</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div className="p-5 sm:p-6 space-y-4 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-6 w-40 rounded bg-slate-200" />
            <div className="h-6 w-20 rounded-full bg-slate-100" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-16 rounded-xl bg-slate-100" />
            ))}
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100" />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="m-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMessage || 'Failed to load subscription details.'}</span>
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
      ) : !subscription ? (
        <div className="px-6 py-10 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
            <Repeat className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#000000]">No active subscription found</p>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Choose a BillSphere plan to unlock full billing automation and higher workspace limits.
          </p>
          <Link
            href="/dashboard/business/checkout"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#2563EB] hover:bg-[#DBEAFE] transition-colors"
          >
            <span>Explore Plans</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="p-5 sm:p-6 space-y-5">
          {(() => {
            const meta = STATUS_STYLES[subscription.status] ?? STATUS_STYLES.PENDING;
            const expiryIso = subscription.endDate ?? subscription.nextBillingDate;
            const remainingDays = subscription.remainingDays;
            const totalDays = subscription.totalDays;
            const progressPct =
              remainingDays !== null && totalDays !== null && totalDays > 0
                ? Math.min(100, Math.max(0, Math.round((remainingDays / totalDays) * 100)))
                : null;

            return (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-bold text-[#000000]">
                        {subscription.planDisplayName}
                      </h3>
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
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {subscription.subscriptionNumber
                        ? `Ref: ${subscription.subscriptionNumber} · `
                        : ''}
                      {formatCurrency(subscription.amount, subscription.currency, 0)} /{' '}
                      {subscription.billingCycle === 'YEARLY' ? 'year' : 'month'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 w-fit">
                    <CheckCircle2
                      className={cn(
                        'h-3.5 w-3.5',
                        subscription.autoRenew ? 'text-emerald-600' : 'text-slate-400',
                      )}
                      aria-hidden="true"
                    />
                    <span>Auto-renew {subscription.autoRenew ? 'On' : 'Off'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-slate-100 bg-[#FAFCFF] p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                      Start Date
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#000000]">
                      {formatShortDate(subscription.startDate)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-[#FAFCFF] p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                      Expiry Date
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#000000]">
                      {formatShortDate(expiryIso)}
                    </p>
                  </div>

                  <div
                    className={cn(
                      'rounded-xl border p-3.5',
                      subscription.isExpiringSoon
                        ? 'border-amber-200 bg-amber-50/70'
                        : 'border-slate-100 bg-[#FAFCFF]',
                    )}
                  >
                    <p
                      className={cn(
                        'flex items-center gap-1.5 text-[11px] font-medium',
                        subscription.isExpiringSoon ? 'text-amber-700' : 'text-slate-500',
                      )}
                    >
                      <Clock
                        className={cn(
                          'h-3.5 w-3.5',
                          subscription.isExpiringSoon ? 'text-amber-600' : 'text-[#2563EB]',
                        )}
                        aria-hidden="true"
                      />
                      Remaining Days
                    </p>
                    <p
                      className={cn(
                        'mt-1 text-sm font-bold tabular-nums',
                        subscription.isExpiringSoon ? 'text-amber-800' : 'text-[#000000]',
                      )}
                    >
                      {remainingDays !== null
                        ? `${remainingDays} day${remainingDays === 1 ? '' : 's'}`
                        : '—'}
                    </p>
                  </div>
                </div>

                {progressPct !== null && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Billing cycle remaining</span>
                      <span className="font-semibold text-[#000000]">{progressPct}% left</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          subscription.isExpiringSoon
                            ? 'bg-amber-500'
                            : subscription.status === 'ACTIVE'
                              ? 'bg-[#2563EB]'
                              : 'bg-slate-400',
                        )}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}
    </section>
  );
}

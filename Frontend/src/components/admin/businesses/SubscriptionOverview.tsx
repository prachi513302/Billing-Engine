'use client';

import React from 'react';
import { AlertCircle, Calendar, IndianRupee, Layers, Repeat } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { formatDate, formatINR } from '@/types/admin-dashboard.types';
import type { BusinessSubscription } from '@/types/admin/admin-business.types';

export interface SubscriptionOverviewProps {
  subscription: BusinessSubscription | null | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
}

const SUB_STATUS_META: Record<
  BusinessSubscription['status'],
  { label: string; badgeClass: string }
> = {
  ACTIVE: { label: 'Active', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PENDING: { label: 'Pending', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  EXPIRED: { label: 'Expired', badgeClass: 'bg-slate-100 text-[#000000] border-slate-200' },
  CANCELLED: { label: 'Cancelled', badgeClass: 'bg-red-50 text-red-700 border-red-200' },
};

export function SubscriptionOverview({
  subscription,
  isLoading,
  isError,
  errorMessage,
}: SubscriptionOverviewProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
            <Repeat className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#000000]">Subscription Overview</h2>
            <p className="text-xs text-[#000000]">Assigned platform billing plan</p>
          </div>
        </div>
        {subscription && (
          <span
            className={cn(
              'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
              (SUB_STATUS_META[subscription.status] ?? SUB_STATUS_META.PENDING).badgeClass,
            )}
          >
            {(SUB_STATUS_META[subscription.status] ?? SUB_STATUS_META.PENDING).label}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{errorMessage || 'Failed to load subscription information.'}</span>
        </div>
      ) : !subscription ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[#000000]">No active subscription assigned</p>
          <p className="mt-1 text-xs text-[#000000]">
            This business does not currently have a subscription plan assigned.
          </p>
        </div>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { label: 'Subscription Plan', value: subscription.planName, icon: Layers },
            {
              label: 'Subscription Status',
              value: (SUB_STATUS_META[subscription.status] ?? SUB_STATUS_META.PENDING).label,
              icon: Repeat,
            },
            {
              label: 'Billing Cycle',
              value: subscription.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly',
              icon: Calendar,
            },
            { label: 'Start Date', value: formatDate(subscription.startDate), icon: Calendar },
            {
              label: 'End Date',
              value: subscription.endDate ? formatDate(subscription.endDate) : 'Ongoing',
              icon: Calendar,
            },
            {
              label: 'Next Renewal Date',
              value: subscription.nextRenewalDate
                ? formatDate(subscription.nextRenewalDate)
                : '—',
              icon: Calendar,
            },
            {
              label: 'Subscription Amount',
              value: formatINR(subscription.amount),
              icon: IndianRupee,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 space-y-1"
              >
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#000000]">
                  <Icon className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                  {item.label}
                </dt>
                <dd className="text-sm font-bold text-[#000000]">{item.value}</dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}

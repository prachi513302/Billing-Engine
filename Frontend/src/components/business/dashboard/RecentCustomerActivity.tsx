'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Mail,
  ShoppingBag,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import type { CustomerActivityItem } from '@/types/business/dashboard.types';
import { formatRelativeTime } from '@/utils/business/format';

export interface RecentCustomerActivityProps {
  activities: CustomerActivityItem[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const ACTIVITY_META: Record<
  CustomerActivityItem['activityType'],
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
    badgeClass: string;
  }
> = {
  CUSTOMER_JOINED: {
    label: 'Joined',
    icon: UserPlus,
    iconClass: 'bg-emerald-50 text-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PURCHASE: {
    label: 'Purchased',
    icon: ShoppingBag,
    iconClass: 'bg-[#EFF6FF] text-[#2563EB]',
    badgeClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
  },
  TRIAL_STARTED: {
    label: 'Free Trial',
    icon: Sparkles,
    iconClass: 'bg-amber-50 text-amber-600',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  INVITATION_ACCEPTED: {
    label: 'Accepted Invite',
    icon: UserCheck,
    iconClass: 'bg-[#EFF6FF] text-[#2563EB]',
    badgeClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
  },
  INVITATION_SENT: {
    label: 'Invite Sent',
    icon: Mail,
    iconClass: 'bg-amber-50 text-amber-600',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

export function RecentCustomerActivity({
  activities,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: RecentCustomerActivityProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 sm:px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#000000]">Recent Customer Activity</h2>
            <p className="text-xs text-slate-500">Purchases, free trials and sign-ups</p>
          </div>
        </div>
        <Link
          href="/dashboard/business/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors w-fit"
        >
          <span>View All</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div className="p-5 sm:p-6 space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-3 animate-pulse">
              <div className="h-9 w-9 rounded-xl bg-slate-100 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-2/3 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="m-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMessage || 'Failed to load customer activity.'}</span>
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
      ) : activities.length === 0 ? (
        <div className="px-6 py-10 text-center flex-1 flex flex-col items-center justify-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-[#000000]">No customer activity yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Purchases and new customers will appear here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 flex-1">
          {activities.map((item) => {
            const meta = ACTIVITY_META[item.activityType] ?? ACTIVITY_META.CUSTOMER_JOINED;
            const Icon = meta.icon;
            return (
              <li
                key={`${item.activityType}-${item.id}`}
                className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                    meta.iconClass,
                  )}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#000000] truncate">{item.name}</p>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {formatRelativeTime(item.occurredAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className="text-[11px] text-slate-500 truncate">{item.email}</p>
                    <span
                      className={cn(
                        'inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                        meta.badgeClass,
                      )}
                    >
                      {meta.label}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

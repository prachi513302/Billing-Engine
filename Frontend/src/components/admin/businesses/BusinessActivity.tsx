'use client';

import React from 'react';
import {
  Activity,
  AlertCircle,
  Ban,
  Building2,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  Repeat,
  XCircle,
} from 'lucide-react';
import { cn } from '@/components/ui/cn';
import {
  formatDateTime,
  type BusinessActivityItem,
  type BusinessActivityType,
} from '@/types/admin/admin-business.types';

export interface BusinessActivityProps {
  activities: BusinessActivityItem[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
}

const ACTIVITY_META: Record<
  BusinessActivityType,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
  }
> = {
  BUSINESS_REGISTERED: {
    label: 'Business Registered',
    icon: Building2,
    iconClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
  },
  SUBSCRIPTION_CREATED: {
    label: 'Subscription Created',
    icon: Repeat,
    iconClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
  },
  SUBSCRIPTION_RENEWED: {
    label: 'Subscription Renewed',
    icon: Repeat,
    iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  },
  PAYMENT_SUCCESSFUL: {
    label: 'Payment Successful',
    icon: CreditCard,
    iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  },
  PAYMENT_FAILED: {
    label: 'Payment Failed',
    icon: XCircle,
    iconClass: 'bg-red-50 text-red-600 border-red-200',
  },
  BUSINESS_SUSPENDED: {
    label: 'Business Suspended',
    icon: Ban,
    iconClass: 'bg-red-50 text-red-600 border-red-200',
  },
  BUSINESS_ACTIVATED: {
    label: 'Business Activated',
    icon: CheckCircle2,
    iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  },
  BUSINESS_DEACTIVATED: {
    label: 'Business Deactivated',
    icon: PauseCircle,
    iconClass: 'bg-amber-50 text-amber-600 border-amber-200',
  },
};

export function BusinessActivity({
  activities,
  isLoading,
  isError,
  errorMessage,
}: BusinessActivityProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-5">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-[#FFFFFF]">
          <Activity className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold text-[#000000]">Business Activity</h2>
          <p className="text-xs text-[#000000]">Verified platform events and audit logs</p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{errorMessage || 'Failed to load business activity.'}</span>
        </div>
      ) : activities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[#000000]">No activity recorded</p>
          <p className="mt-1 text-xs text-[#000000]">
            Events will appear here as activity occurs for this business.
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {activities.map((item) => {
            const meta = ACTIVITY_META[item.type] ?? ACTIVITY_META.BUSINESS_REGISTERED;
            const Icon = meta.icon;
            return (
              <li
                key={item.id}
                className="flex items-start gap-3.5 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5"
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                    meta.iconClass,
                  )}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <p className="text-sm font-bold text-[#000000]">{meta.label}</p>
                    <span className="text-[11px] font-medium text-[#000000]">
                      {formatDateTime(item.occurredAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#000000] leading-relaxed">{item.description}</p>
                  {item.reason && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-100 rounded-lg px-2.5 py-1.5 w-fit">
                      Reason: {item.reason}
                    </p>
                  )}
                  {item.performedBy && (
                    <p className="text-[11px] text-[#000000]">
                      Performed by: <span className="font-semibold">{item.performedBy}</span>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

'use client';

import React from 'react';
import { cn } from '@/components/ui/cn';
import type {
  CancellationStatus,
  RenewalStatus,
  SubscriptionChangeStatus,
  SubscriptionChangeType,
  SubscriptionHistoryEventType,
  SubscriptionStatus,
} from '@/types/subscription.types';
import { formatEventLabel } from '@/types/subscription.types';

const SUB_STATUS_STYLES: Record<SubscriptionStatus, { label: string; badge: string; dot: string }> = {
  ACTIVE: {
    label: 'Active',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  PENDING: {
    label: 'Pending',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  EXPIRED: {
    label: 'Expired',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
  },
  CANCELLED: {
    label: 'Cancelled',
    badge: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
  },
};

export function SubscriptionStatusBadge({ status }: { status: SubscriptionStatus }) {
  const cfg = SUB_STATUS_STYLES[status] ?? SUB_STATUS_STYLES.PENDING;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        cfg.badge,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

const RENEWAL_STYLES: Record<RenewalStatus, { label: string; badge: string }> = {
  DUE_TODAY: { label: 'Due Today', badge: 'bg-red-50 text-red-700 border-red-200' },
  DUE_SOON: { label: 'Due Soon', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  UPCOMING: { label: 'Upcoming', badge: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]' },
  OVERDUE: { label: 'Overdue', badge: 'bg-red-100 text-red-800 border-red-300' },
  AUTO_RENEW_OFF: { label: 'Manual Renewal', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  SCHEDULED_CANCELLATION: {
    label: 'Ending (Cancel Scheduled)',
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
  },
};

export function RenewalStatusBadge({ status }: { status: RenewalStatus }) {
  const cfg = RENEWAL_STYLES[status] ?? RENEWAL_STYLES.UPCOMING;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        cfg.badge,
      )}
    >
      {cfg.label}
    </span>
  );
}

export function ChangeTypeBadge({ type }: { type: SubscriptionChangeType }) {
  const isUpgrade = type === 'UPGRADE';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        isUpgrade
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-amber-50 text-amber-700 border-amber-200',
      )}
    >
      {isUpgrade ? 'Upgrade' : type === 'SWITCH' ? 'Switch' : 'Downgrade'}
    </span>
  );
}

export function ChangeStatusBadge({ status }: { status: SubscriptionChangeStatus }) {
  const styles: Record<SubscriptionChangeStatus, string> = {
    APPLIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
    CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
    AWAITING_PAYMENT: 'bg-amber-50 text-amber-700 border-amber-200',
    NEEDS_RECONCILIATION: 'bg-red-50 text-red-700 border-red-200',
    RESOLVED: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  const labels: Record<SubscriptionChangeStatus, string> = {
    APPLIED: 'Applied',
    PENDING: 'Scheduled',
    CANCELLED: 'Cancelled',
    AWAITING_PAYMENT: 'Waiting for payment',
    NEEDS_RECONCILIATION: 'Needs review',
    RESOLVED: 'Resolved',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        styles[status] ?? styles.PENDING,
      )}
    >
      {labels[status] ?? status}
    </span>
  );
}

export function CancellationStatusBadge({ status }: { status: CancellationStatus }) {
  const styles: Record<CancellationStatus, string> = {
    REQUESTED: 'bg-amber-50 text-amber-700 border-amber-200',
    SCHEDULED: 'bg-orange-50 text-orange-700 border-orange-200',
    COMPLETED: 'bg-red-50 text-red-700 border-red-200',
    WITHDRAWN: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const labels: Record<CancellationStatus, string> = {
    REQUESTED: 'Requested',
    SCHEDULED: 'Scheduled',
    COMPLETED: 'Completed',
    WITHDRAWN: 'Withdrawn',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        styles[status] ?? styles.REQUESTED,
      )}
    >
      {labels[status] ?? status}
    </span>
  );
}

export function HistoryEventBadge({ eventType }: { eventType: SubscriptionHistoryEventType }) {
  const styles: Partial<Record<SubscriptionHistoryEventType, string>> = {
    CREATED: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
    ACTIVATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    RENEWED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    UPGRADED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    DOWNGRADED: 'bg-amber-50 text-amber-700 border-amber-200',
    CANCELLED: 'bg-red-50 text-red-700 border-red-200',
    CANCELLATION_REQUESTED: 'bg-orange-50 text-orange-700 border-orange-200',
    EXPIRED: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        styles[eventType] ?? 'bg-slate-100 text-slate-700 border-slate-200',
      )}
    >
      {formatEventLabel(eventType)}
    </span>
  );
}

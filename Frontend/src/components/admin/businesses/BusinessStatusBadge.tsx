'use client';

import React from 'react';
import { cn } from '@/components/ui/cn';
import type { ManagedBusinessStatus } from '@/types/admin/admin-business.types';

const STATUS_META: Record<
  ManagedBusinessStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  ACTIVE: {
    label: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  INACTIVE: {
    label: 'Inactive',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  PENDING_VERIFICATION: {
    label: 'Inactive',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  SUSPENDED: {
    label: 'Suspended',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    dotClass: 'bg-red-500',
  },
};

export function BusinessStatusBadge({ status }: { status: ManagedBusinessStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.INACTIVE;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        meta.badgeClass,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dotClass)} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

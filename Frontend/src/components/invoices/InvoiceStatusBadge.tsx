'use client';

import React from 'react';
import { cn } from '@/components/ui/cn';
import type {
  CreditNoteStatus,
  InvoiceHistoryEventType,
  InvoiceStatus,
} from '@/types/invoice.types';
import { formatInvoiceEventLabel } from '@/types/invoice.types';

const STATUS_STYLES: Record<InvoiceStatus, { label: string; cls: string; dot: string }> = {
  PAID: {
    label: 'Paid',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  UNPAID: {
    label: 'Unpaid',
    cls: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  PARTIALLY_PAID: {
    label: 'Partially Paid',
    cls: 'bg-amber-50 text-amber-800 border-amber-300',
    dot: 'bg-amber-600',
  },
  OVERDUE: {
    label: 'Overdue',
    cls: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
  },
  DRAFT: {
    label: 'Draft',
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
  },
  ISSUED: {
    label: 'Issued',
    cls: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
    dot: 'bg-[#2563EB]',
  },
  CANCELLED: {
    label: 'Cancelled',
    cls: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-600',
  },
};

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const cfg = STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        cfg.cls,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function CreditNoteStatusBadge({ status }: { status: CreditNoteStatus }) {
  const styles: Record<CreditNoteStatus, string> = {
    DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
    ISSUED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    APPLIED: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
    VOID: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        styles[status] ?? styles.DRAFT,
      )}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export function InvoiceEventBadge({ eventType }: { eventType: InvoiceHistoryEventType }) {
  const map: Partial<Record<InvoiceHistoryEventType, string>> = {
    CREATED: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
    ISSUED: 'bg-[#EFF6FF] text-[#1E3A8A] border-[#BFDBFE]',
    FULLY_PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PARTIALLY_PAID: 'bg-amber-50 text-amber-700 border-amber-200',
    OVERDUE: 'bg-red-50 text-red-700 border-red-200',
    CANCELLED: 'bg-red-50 text-red-700 border-red-200',
    CREDIT_NOTE_ISSUED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        map[eventType] ?? 'bg-slate-100 text-slate-700 border-slate-200',
      )}
    >
      {formatInvoiceEventLabel(eventType)}
    </span>
  );
}

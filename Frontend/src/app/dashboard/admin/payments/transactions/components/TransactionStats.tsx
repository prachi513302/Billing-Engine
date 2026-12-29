'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  XCircle,
} from 'lucide-react';

export interface TransactionStatsData {
  totalTransactions: number;
  successfulTransactions: number;
  pendingTransactions: number;
  failedTransactions: number;
  refundedTransactions: number;
  totalAmountCollected: number;
  grossCollectedAmount: number;
  totalRefundedAmount: number;
  currency: string;
}

export interface TransactionStatsProps {
  stats?: TransactionStatsData;
  isLoading: boolean;
}

function formatMoney(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function TransactionStats({ stats, isLoading }: TransactionStatsProps) {
  const cards = [
    {
      label: 'Total Transactions',
      value: (stats?.totalTransactions ?? 0).toLocaleString('en-IN'),
      subtitle: `${stats?.refundedTransactions ?? 0} refunded`,
      icon: CreditCard,
      accent: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
    },
    {
      label: 'Successful',
      value: (stats?.successfulTransactions ?? 0).toLocaleString('en-IN'),
      subtitle: 'Verified payments',
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      label: 'Pending',
      value: (stats?.pendingTransactions ?? 0).toLocaleString('en-IN'),
      subtitle: 'Awaiting verification',
      icon: Clock,
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      label: 'Failed',
      value: (stats?.failedTransactions ?? 0).toLocaleString('en-IN'),
      subtitle: 'Excluded from revenue',
      icon: XCircle,
      accent: 'bg-red-50 text-red-700 border-red-200',
    },
    {
      label: 'Total Amount Collected',
      value: formatMoney(stats?.totalAmountCollected ?? 0, stats?.currency),
      subtitle:
        (stats?.totalRefundedAmount ?? 0) > 0
          ? `After ${formatMoney(stats?.totalRefundedAmount ?? 0, stats?.currency)} refunded`
          : 'Net verified revenue',
      icon: IndianRupee,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] transition-colors hover:border-[#BFDBFE]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                  {card.label}
                </p>
                {isLoading ? (
                  <div className="h-7 w-24 animate-pulse rounded-lg bg-slate-200" />
                ) : (
                  <p className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] truncate tabular-nums">
                    {card.value}
                  </p>
                )}
              </div>
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${card.accent}`}
                aria-hidden="true"
              >
                <Icon className="h-5 w-5" />
              </span>
            </div>
            {!isLoading && (
              <p className="mt-2.5 text-xs text-slate-500 truncate">{card.subtitle}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

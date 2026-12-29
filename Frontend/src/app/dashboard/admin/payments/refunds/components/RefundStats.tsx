'use client';

import React from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  IndianRupee,
  RotateCcw,
  ThumbsUp,
} from 'lucide-react';
import { formatRefundCurrency, type RefundStatsData } from '../types/refund.types';

export interface RefundStatsProps {
  stats?: RefundStatsData;
  isLoading: boolean;
}

export function RefundStats({ stats, isLoading }: RefundStatsProps) {
  const cards = [
    {
      label: 'Total Requests',
      value: (stats?.totalRefundRequests ?? 0).toLocaleString('en-IN'),
      subtitle: `${stats?.processingRefunds ?? 0} processing • ${stats?.failedRefunds ?? 0} failed`,
      icon: RotateCcw,
      accent: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
    },
    {
      label: 'Pending Refunds',
      value: (stats?.pendingRefunds ?? 0).toLocaleString('en-IN'),
      subtitle: 'Awaiting review',
      icon: Clock,
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      label: 'Approved Refunds',
      value: (stats?.approvedRefunds ?? 0).toLocaleString('en-IN'),
      subtitle: 'Ready to process',
      icon: ThumbsUp,
      accent: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    {
      label: 'Completed Refunds',
      value: (stats?.completedRefunds ?? 0).toLocaleString('en-IN'),
      subtitle: 'Gateway confirmed',
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      label: 'Rejected Refunds',
      value: (stats?.rejectedRefunds ?? 0).toLocaleString('en-IN'),
      subtitle: 'Declined by admin',
      icon: Ban,
      accent: 'bg-slate-100 text-slate-700 border-slate-200',
    },
    {
      label: 'Total Refunded',
      value: formatRefundCurrency(stats?.totalRefundedAmount ?? 0, stats?.currency),
      subtitle: 'Completed payouts only',
      icon: IndianRupee,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-4 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] transition-colors hover:border-[#BFDBFE]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                  {card.label}
                </p>
                {isLoading ? (
                  <div className="h-7 w-20 animate-pulse rounded-lg bg-slate-200" />
                ) : (
                  <p className="text-xl font-bold tracking-tight text-[#0F172A] truncate tabular-nums">
                    {card.value}
                  </p>
                )}
              </div>
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.accent}`}
                aria-hidden="true"
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>
            {!isLoading && (
              <p className="mt-2 text-[11px] text-slate-500 truncate">{card.subtitle}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

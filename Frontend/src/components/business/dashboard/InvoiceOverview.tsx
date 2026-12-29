'use client';

import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AlertCircle, PieChart as PieChartIcon } from 'lucide-react';
import type { InvoiceStatusBucket, InvoiceStatusItem } from '@/types/business/dashboard.types';
import { formatCount, formatCurrency } from '@/utils/business/format';

export interface InvoiceOverviewProps {
  total: number;
  items: InvoiceStatusItem[];
  currency: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const STATUS_COLORS: Record<InvoiceStatusBucket, string> = {
  PAID: '#16A34A',
  PENDING: '#F59E0B',
  OVERDUE: '#DC2626',
  DRAFT: '#64748B',
  CANCELLED: '#94A3B8',
};

function InvoiceStatusTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: Array<{ payload?: InvoiceStatusItem }>;
  currency: string;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 py-2 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.16)]">
      <p className="text-xs font-semibold text-[#000000]">{item.label}</p>
      <p className="text-xs text-slate-600 mt-0.5">
        {formatCount(item.count, currency)} invoice{item.count === 1 ? '' : 's'}
      </p>
      <p className="text-xs font-bold text-[#000000] mt-0.5">
        {formatCurrency(item.amount, currency)}
      </p>
    </div>
  );
}

export function InvoiceOverview({
  total,
  items,
  currency,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: InvoiceOverviewProps) {
  const nonZeroItems = items.filter((item) => item.count > 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col h-full">
      <div className="flex items-center gap-2 mb-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
          <PieChartIcon className="h-4 w-4" aria-hidden="true" />
        </span>
        <h2 className="text-base font-semibold text-[#000000]">Invoice Status Overview</h2>
      </div>
      <p className="text-xs text-slate-500 mb-5">Breakdown of invoices in the selected period</p>

      {isLoading ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5">
          <div className="h-44 w-44 rounded-full bg-slate-100 animate-pulse" />
          <div className="grid w-full grid-cols-2 gap-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-9 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex flex-1 min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 text-center text-sm text-red-700"
        >
          <AlertCircle className="h-6 w-6 text-red-600" aria-hidden="true" />
          <p>{errorMessage || 'Failed to load invoice status overview.'}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              Retry
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <div className="relative h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                {total > 0 ? (
                  <Pie
                    data={nonZeroItems}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={84}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {nonZeroItems.map((entry) => (
                      <Cell key={entry.status} fill={STATUS_COLORS[entry.status]} />
                    ))}
                  </Pie>
                ) : (
                  <Pie
                    data={[{ label: 'No invoices', count: 1 }]}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={84}
                    strokeWidth={0}
                    isAnimationActive={false}
                  >
                    <Cell fill="#E2E8F0" />
                  </Pie>
                )}
                {total > 0 && <Tooltip content={<InvoiceStatusTooltip currency={currency} />} />}
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-bold text-[#000000] tabular-nums">
                {formatCount(total, currency)}
              </span>
              <span className="text-[11px] font-medium text-slate-500">Invoices</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => {
              const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
              return (
                <div
                  key={item.status}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: STATUS_COLORS[item.status] }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-[#000000] truncate">
                      {item.label}
                    </span>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-xs font-bold text-[#000000]">
                      {formatCount(item.count, currency)}
                    </span>
                    <span className="ml-1 text-[10px] text-slate-500">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, CreditCard } from 'lucide-react';
import type {
  PaymentStatus,
  PaymentStatusItem,
  PaymentTrendPoint,
} from '@/types/business/dashboard.types';
import {
  formatCompactCurrency,
  formatCount,
  formatCurrency,
} from '@/utils/business/format';

export interface PaymentOverviewProps {
  totalTransactions: number;
  totalCollected: number;
  statusBreakdown: PaymentStatusItem[];
  trend: PaymentTrendPoint[];
  currency: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

const PAYMENT_STATUS_COLORS: Record<PaymentStatus, { dot: string; badge: string }> = {
  SUCCESS: { dot: '#16A34A', badge: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
  PENDING: { dot: '#F59E0B', badge: 'bg-amber-50 border-amber-200 text-amber-800' },
  FAILED: { dot: '#DC2626', badge: 'bg-red-50 border-red-200 text-red-800' },
  REFUNDED: { dot: '#64748B', badge: 'bg-slate-100 border-slate-200 text-slate-700' },
};

function PaymentTooltip({
  active,
  payload,
  label,
  currency,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
  currency: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 py-2.5 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.16)] space-y-1">
      <p className="text-[11px] font-semibold text-[#000000]">{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center justify-between gap-4 text-xs">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            {entry.name}
          </span>
          <span className="font-bold text-[#000000] tabular-nums">
            {formatCurrency(Number(entry.value ?? 0), currency)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function PaymentOverview({
  totalTransactions,
  totalCollected,
  statusBreakdown,
  trend,
  currency,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: PaymentOverviewProps) {
  const hasAmounts = trend.some(
    (p) => p.successful > 0 || p.pending > 0 || p.failed > 0 || p.refunded > 0,
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col h-full">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold text-[#000000]">Payment Overview</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Payment volume across successful, pending, failed, and refunded transactions
          </p>
        </div>

        {!isLoading && !isError && (
          <div className="text-left sm:text-right shrink-0">
            <p className="text-xs text-slate-500">
              {formatCount(totalTransactions, currency)} transactions
            </p>
            <p className="text-sm font-bold text-[#000000] tabular-nums">
              {formatCurrency(totalCollected, currency)} collected
            </p>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
          <div className="h-[220px] w-full rounded-xl bg-slate-100 animate-pulse" />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="flex h-[280px] flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 text-center text-sm text-red-700"
        >
          <AlertCircle className="h-6 w-6 text-red-600" aria-hidden="true" />
          <p>{errorMessage || 'Failed to load payment overview.'}</p>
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
        <div className="flex flex-1 flex-col gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {statusBreakdown.map((item) => {
              const style = PAYMENT_STATUS_COLORS[item.status] ?? PAYMENT_STATUS_COLORS.PENDING;
              return (
                <div
                  key={item.status}
                  className={`rounded-xl border px-3 py-2.5 ${style.badge}`}
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-medium">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: style.dot }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <p className="mt-1 text-sm font-bold tabular-nums">
                    {formatCurrency(item.amount, currency, 0)}
                  </p>
                  <p className="text-[10px] opacity-80 tabular-nums">
                    {formatCount(item.count, currency)} txn{item.count === 1 ? '' : 's'}
                  </p>
                </div>
              );
            })}
          </div>

          {trend.length === 0 ? (
            <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center">
              <p className="text-sm font-medium text-[#000000]">No payment data available</p>
            </div>
          ) : (
            <div className="relative h-[220px] w-full">
              {!hasAmounts && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                  <span className="rounded-full border border-slate-200 bg-[#FFFFFF]/95 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
                    No payment transactions in this period
                  </span>
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <defs>
                    <linearGradient id="bizPaySuccess" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16A34A" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#16A34A" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="bizPayPending" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#334155', fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                    minTickGap={16}
                  />
                  <YAxis
                    tickFormatter={(val) => formatCompactCurrency(Number(val), currency)}
                    tick={{ fill: '#334155', fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    width={62}
                  />
                  <Tooltip content={<PaymentTooltip currency={currency} />} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} iconType="circle" />
                  <Area
                    type="monotone"
                    dataKey="successful"
                    name="Successful"
                    stroke="#16A34A"
                    fill="url(#bizPaySuccess)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="pending"
                    name="Pending"
                    stroke="#F59E0B"
                    fill="url(#bizPayPending)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="failed"
                    name="Failed"
                    stroke="#DC2626"
                    fill="transparent"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

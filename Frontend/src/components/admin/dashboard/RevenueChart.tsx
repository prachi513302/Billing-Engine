'use client';

import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, TrendingUp } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import {
  REVENUE_PERIOD_OPTIONS,
  formatCompactINR,
  formatINR,
  type RevenueOverview,
  type RevenuePeriod,
} from '@/types/admin-dashboard.types';

export interface RevenueChartProps {
  period: RevenuePeriod;
  onPeriodChange: (period: RevenuePeriod) => void;
  data?: RevenueOverview;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

function RevenueTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const value = Number(payload[0]?.value ?? 0);
  return (
    <div className="rounded-xl border border-[#DBEAFE] bg-[#FFFFFF] px-3.5 py-2.5 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.16)]">
      <p className="text-[11px] font-medium text-[#000000]">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-[#000000]">{formatINR(value)}</p>
    </div>
  );
}

export function RevenueChart({
  period,
  onPeriodChange,
  data,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: RevenueChartProps) {
  const points = data?.points ?? [];
  const hasRevenue = points.some((p) => p.revenue > 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold text-[#000000]">Revenue Overview</h2>
          </div>
          <p className="text-xs text-[#000000]">
            Collected platform revenue in INR{' '}
            {data ? (
              <span className="font-semibold text-[#000000]">
                ({formatINR(data.totalRevenue)} total in period)
              </span>
            ) : null}
          </p>
        </div>

        <div
          role="group"
          aria-label="Revenue period filter"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
        >
          {REVENUE_PERIOD_OPTIONS.map((option) => {
            const active = period === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onPeriodChange(option.value)}
                aria-pressed={active}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap',
                  active
                    ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                    : 'text-[#000000] hover:bg-[#FFFFFF] hover:text-[#2563EB]',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="h-[290px] w-full rounded-xl bg-slate-100 animate-pulse" />
      ) : isError ? (
        <div
          role="alert"
          className="flex h-[290px] flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 text-center text-sm text-red-700"
        >
          <AlertCircle className="h-6 w-6 text-red-600" aria-hidden="true" />
          <p>{errorMessage || 'Failed to load revenue chart data.'}</p>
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
      ) : points.length === 0 ? (
        <div className="flex h-[290px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center">
          <p className="text-sm font-medium text-[#000000]">No revenue data available</p>
          <p className="mt-1 text-xs text-[#000000]">
            Collected payments will appear here over time.
          </p>
        </div>
      ) : (
        <div className="relative h-[290px] w-full">
          {!hasRevenue && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <span className="rounded-full border border-slate-200 bg-[#FFFFFF]/95 px-3 py-1 text-xs font-medium text-[#000000] shadow-sm">
                No successful payments recorded in this period
              </span>
            </div>
          )}
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#000000', fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: '#E2E8F0' }}
                minTickGap={16}
              />
              <YAxis
                tickFormatter={formatCompactINR}
                tick={{ fill: '#000000', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={58}
              />
              <Tooltip content={<RevenueTooltip />} />
              <Line
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#2563EB"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#2563EB', strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: '#2563EB', stroke: '#DBEAFE', strokeWidth: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

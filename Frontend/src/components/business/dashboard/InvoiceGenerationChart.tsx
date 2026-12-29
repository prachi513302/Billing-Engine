'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BarChart3 } from 'lucide-react';
import type { InvoiceGenerationPoint } from '@/types/business/dashboard.types';

export interface InvoiceGenerationChartProps {
  points: InvoiceGenerationPoint[];
  granularity: 'day' | 'month';
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

function GenerationTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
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
          <span className="font-bold text-[#000000] tabular-nums">{entry.value ?? 0}</span>
        </div>
      ))}
    </div>
  );
}

export function InvoiceGenerationChart({
  points,
  granularity,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: InvoiceGenerationChartProps) {
  const hasInvoices = points.some((p) => p.total > 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col h-full">
      <div className="flex items-center gap-2 mb-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
        </span>
        <h2 className="text-base font-semibold text-[#000000]">
          {granularity === 'day' ? 'Daily Invoice Generation' : 'Monthly Invoice Generation'}
        </h2>
      </div>
      <p className="text-xs text-slate-500 mb-5">
        Invoices generated grouped by paid, pending, and overdue status
      </p>

      {isLoading ? (
        <div className="h-[280px] w-full rounded-xl bg-slate-100 animate-pulse" />
      ) : isError ? (
        <div
          role="alert"
          className="flex h-[280px] flex-col items-center justify-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 text-center text-sm text-red-700"
        >
          <AlertCircle className="h-6 w-6 text-red-600" aria-hidden="true" />
          <p>{errorMessage || 'Failed to load invoice generation chart.'}</p>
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
        <div className="flex h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center">
          <p className="text-sm font-medium text-[#000000]">No invoice generation data</p>
          <p className="mt-1 text-xs text-slate-500">
            Generated invoices will be charted here over time.
          </p>
        </div>
      ) : (
        <div className="relative h-[280px] w-full">
          {!hasInvoices && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <span className="rounded-full border border-slate-200 bg-[#FFFFFF]/95 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
                No invoices generated in this period
              </span>
            </div>
          )}
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#334155', fontSize: 12 }}
                tickLine={false}
                axisLine={{ stroke: '#E2E8F0' }}
                minTickGap={16}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#334155', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                width={38}
              />
              <Tooltip content={<GenerationTooltip />} cursor={{ fill: '#F1F5F9' }} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} iconType="circle" />
              <Bar dataKey="paid" name="Paid" stackId="inv" fill="#16A34A" radius={[0, 0, 0, 0]} maxBarSize={36} />
              <Bar dataKey="pending" name="Pending" stackId="inv" fill="#F59E0B" radius={[0, 0, 0, 0]} maxBarSize={36} />
              <Bar dataKey="overdue" name="Overdue" stackId="inv" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

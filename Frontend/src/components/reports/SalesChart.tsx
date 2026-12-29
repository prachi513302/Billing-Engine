'use client';

import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/components/ui/cn';
import {
  formatReportCurrency,
  type SalesBreakdownItem,
  type SalesTrendPoint,
} from '@/types/report.types';

const CHART_COLORS = [
  '#2563EB',
  '#10B981',
  '#6366F1',
  '#F59E0B',
  '#0EA5E9',
  '#EF4444',
  '#8B5CF6',
  '#14B8A6',
];

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs font-medium text-slate-500">
      {message}
    </div>
  );
}

function ChartSkeleton() {
  return <div className="h-[260px] w-full animate-pulse rounded-xl bg-slate-100" />;
}

export interface SalesChartProps {
  monthlyTrend: SalesTrendPoint[];
  salesByBusiness: SalesBreakdownItem[];
  salesByCustomer: SalesBreakdownItem[];
  salesByProduct: SalesBreakdownItem[];
  isLoading: boolean;
}

export function SalesChart({
  monthlyTrend,
  salesByBusiness,
  salesByCustomer,
  salesByProduct,
  isLoading,
}: SalesChartProps) {
  const [dimension, setDimension] = useState<'business' | 'customer' | 'product'>('business');

  const activeBreakdown =
    dimension === 'business'
      ? salesByBusiness
      : dimension === 'customer'
        ? salesByCustomer
        : salesByProduct;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Line Chart: Monthly Sales Trend */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] xl:col-span-2">
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Monthly Sales Trend</h3>
            <p className="text-xs text-slate-500">
              Invoiced sales value vs collected payment amount (excluding cancelled &amp; draft invoices)
            </p>
          </div>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : monthlyTrend.length === 0 ? (
          <EmptyChart message="No sales trend data available for the selected range." />
        ) : (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrend} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  tick={{ fontSize: 12, fill: '#475569' }}
                  tickFormatter={(v: number) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip
                  formatter={(value) => formatReportCurrency(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: '#DBEAFE',
                    boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="salesAmount"
                  name="Invoiced Sales"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="collectedAmount"
                  name="Collected Amount"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Bar Chart: Sales Comparison */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Sales Comparison</h3>
            <p className="text-xs text-slate-500">Top contributors by invoiced sales</p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            {(['business', 'customer', 'product'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setDimension(tab)}
                className={cn(
                  'rounded-md px-2.5 py-1 capitalize transition-colors',
                  dimension === tab
                    ? 'bg-[#FFFFFF] text-[#2563EB] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]',
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : activeBreakdown.length === 0 ? (
          <EmptyChart message={`No sales breakdown by ${dimension} found.`} />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={activeBreakdown.slice(0, 6)}
                margin={{ top: 8, right: 12, left: 4, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 12)}…` : v)}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v: number) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip formatter={(value) => formatReportCurrency(Number(value ?? 0))} />
                <Bar dataKey="salesAmount" name="Sales" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Pie Chart: Sales Distribution */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Sales Distribution</h3>
          <p className="text-xs text-slate-500 capitalize">Share of sales by {dimension}</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : activeBreakdown.length === 0 ? (
          <EmptyChart message="No sales distribution data available." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeBreakdown.slice(0, 8)}
                  dataKey="salesAmount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={88}
                  label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                >
                  {activeBreakdown.slice(0, 8).map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => formatReportCurrency(Number(value ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

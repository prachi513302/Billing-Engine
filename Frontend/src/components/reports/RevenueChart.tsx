'use client';

import React from 'react';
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
import {
  formatReportCurrency,
  type RevenueBreakdownItem,
  type RevenueTrendPoint,
} from '@/types/report.types';

const COLORS = ['#2563EB', '#10B981', '#6366F1', '#F59E0B', '#0EA5E9', '#EF4444'];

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

export interface RevenueChartProps {
  monthlyTrend: RevenueTrendPoint[];
  revenueByBusiness: RevenueBreakdownItem[];
  revenueByPaymentMethod: RevenueBreakdownItem[];
  isLoading: boolean;
}

export function RevenueChart({
  monthlyTrend,
  revenueByBusiness,
  revenueByPaymentMethod,
  isLoading,
}: RevenueChartProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Monthly Revenue Trend */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] xl:col-span-2">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Monthly Revenue Trend</h3>
          <p className="text-xs text-slate-500">
            Verified successful payments vs subscription revenue, invoice collections, and refunds
          </p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : monthlyTrend.length === 0 ? (
          <EmptyChart message="No collected revenue records in the selected period." />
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
                <Tooltip formatter={(value) => formatReportCurrency(Number(value ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="collectedRevenue"
                  name="Total Collected"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="subscriptionRevenue"
                  name="Subscription Revenue"
                  stroke="#6366F1"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="invoiceCollections"
                  name="Invoice Collections"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="refundAmount"
                  name="Refunds / Credits"
                  stroke="#EF4444"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Revenue Comparison by Business */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Revenue by Business</h3>
          <p className="text-xs text-slate-500">Top businesses by verified collected payments</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : revenueByBusiness.length === 0 ? (
          <EmptyChart message="No business revenue breakdown available." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={revenueByBusiness.slice(0, 6)}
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
                <Bar dataKey="amount" name="Collected Revenue" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Payment Method Distribution Donut Chart */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Payment Method Distribution</h3>
          <p className="text-xs text-slate-500">Breakdown by allocated payment method</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : revenueByPaymentMethod.length === 0 ? (
          <EmptyChart message="No payment method distribution data available." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={revenueByPaymentMethod}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {revenueByPaymentMethod.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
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

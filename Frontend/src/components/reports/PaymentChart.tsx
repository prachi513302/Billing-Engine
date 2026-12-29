'use client';

import React from 'react';
import {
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
  type PaymentTrendPoint,
  type RevenueBreakdownItem,
  type StatusDistributionItem,
} from '@/types/report.types';

const STATUS_COLOR_MAP: Record<string, string> = {
  SUCCESS: '#10B981',
  PENDING: '#F59E0B',
  FAILED: '#EF4444',
  REFUNDED: '#8B5CF6',
};

const METHOD_COLORS = ['#2563EB', '#0EA5E9', '#6366F1', '#10B981', '#F59E0B', '#64748B'];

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

export interface PaymentChartProps {
  monthlyTrend: PaymentTrendPoint[];
  statusDistribution: StatusDistributionItem[];
  methodDistribution: RevenueBreakdownItem[];
  isLoading: boolean;
}

export function PaymentChart({
  monthlyTrend,
  statusDistribution,
  methodDistribution,
  isLoading,
}: PaymentChartProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Payment Trends Line Chart */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] xl:col-span-2">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Payment Trends</h3>
          <p className="text-xs text-slate-500">
            Monthly verified successful, pending, and failed transaction volume
          </p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : monthlyTrend.length === 0 ? (
          <EmptyChart message="No payment trend records found." />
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
                  dataKey="successfulAmount"
                  name="Successful"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="pendingAmount"
                  name="Pending"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="failedAmount"
                  name="Failed"
                  stroke="#EF4444"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Status Distribution Donut */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Payment Status Distribution</h3>
          <p className="text-xs text-slate-500">Transactions grouped by status</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : statusDistribution.length === 0 ? (
          <EmptyChart message="No status distribution available." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDistribution}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={86}
                  paddingAngle={2}
                >
                  {statusDistribution.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLOR_MAP[entry.status] ?? '#2563EB'}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Method Distribution Pie */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Payment Method Distribution</h3>
          <p className="text-xs text-slate-500">Allocated amount by payment method</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : methodDistribution.length === 0 ? (
          <EmptyChart message="No method distribution available." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={methodDistribution}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={86}
                  label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
                >
                  {methodDistribution.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={METHOD_COLORS[idx % METHOD_COLORS.length]}
                    />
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

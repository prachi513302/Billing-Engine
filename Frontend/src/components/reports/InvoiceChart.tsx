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
  type InvoiceTrendPoint,
  type StatusDistributionItem,
} from '@/types/report.types';

const STATUS_COLOR_MAP: Record<string, string> = {
  PAID: '#10B981',
  PARTIALLY_PAID: '#F59E0B',
  UNPAID: '#2563EB',
  ISSUED: '#0EA5E9',
  OVERDUE: '#EF4444',
  DRAFT: '#94A3B8',
  CANCELLED: '#64748B',
};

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

export interface InvoiceChartProps {
  statusDistribution: StatusDistributionItem[];
  monthlyGeneration: InvoiceTrendPoint[];
  isLoading: boolean;
}

export function InvoiceChart({
  statusDistribution,
  monthlyGeneration,
  isLoading,
}: InvoiceChartProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      {/* Status Distribution Pie */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Invoice Status Distribution</h3>
          <p className="text-xs text-slate-500">Count of invoices by effective status</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : statusDistribution.length === 0 ? (
          <EmptyChart message="No invoices match the selected filters." />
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
                  outerRadius={84}
                  label={({ percent }) => `${((percent ?? 0) * 100).toFixed(0)}%`}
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

      {/* Monthly Invoice Generation Bar */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Monthly Invoice Generation</h3>
          <p className="text-xs text-slate-500">Number of invoices issued each month</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : monthlyGeneration.length === 0 ? (
          <EmptyChart message="No monthly generation records found." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyGeneration} margin={{ top: 8, right: 8, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="invoiceCount" name="Invoices" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Invoice Payment Trends Line */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Invoice Payment Trends</h3>
          <p className="text-xs text-slate-500">Billed amount vs collected amount</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : monthlyGeneration.length === 0 ? (
          <EmptyChart message="No invoice payment trend data available." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyGeneration} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v: number) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip formatter={(value) => formatReportCurrency(Number(value ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="totalAmount"
                  name="Billed"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="paidAmount"
                  name="Paid"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

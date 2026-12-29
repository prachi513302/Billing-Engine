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
import type {
  PlanDistributionItem,
  StatusDistributionItem,
  SubscriptionTrendPoint,
} from '@/types/report.types';

const STATUS_COLOR_MAP: Record<string, string> = {
  ACTIVE: '#10B981',
  PENDING: '#F59E0B',
  EXPIRED: '#EF4444',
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

export interface SubscriptionChartProps {
  growthTrend: SubscriptionTrendPoint[];
  statusDistribution: StatusDistributionItem[];
  planDistribution: PlanDistributionItem[];
  isLoading: boolean;
}

export function SubscriptionChart({
  growthTrend,
  statusDistribution,
  planDistribution,
  isLoading,
}: SubscriptionChartProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Subscription Growth Trend */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] xl:col-span-2">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Subscription Growth Trend</h3>
          <p className="text-xs text-slate-500">
            New subscriptions, cumulative active growth, and cancellations by month
          </p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : growthTrend.length === 0 ? (
          <EmptyChart message="No subscription growth records available." />
        ) : (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growthTrend} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="newSubscriptions"
                  name="New Subscriptions"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="activeCumulative"
                  name="Cumulative Net Active"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="cancelledSubscriptions"
                  name="Cancelled"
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
          <h3 className="text-sm font-bold text-[#0F172A]">Subscription Status Distribution</h3>
          <p className="text-xs text-slate-500">Current lifecycle status breakdown</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : statusDistribution.length === 0 ? (
          <EmptyChart message="No subscription status data available." />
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

      {/* Plan Distribution Bar Chart */}
      <div className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-[#0F172A]">Subscription Plan Distribution</h3>
          <p className="text-xs text-slate-500">Active &amp; historical count per plan</p>
        </div>

        {isLoading ? (
          <ChartSkeleton />
        ) : planDistribution.length === 0 ? (
          <EmptyChart message="No subscription plan distribution found." />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={planDistribution}
                margin={{ top: 8, right: 12, left: -12, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="planName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 12)}…` : v)}
                />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Subscriptions" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarClock, History, PieChart as PieChartIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { SubscriptionDashboardStats, SubscriptionStatus } from '@/types/subscription.types';
import {
  formatMoney,
  formatSubscriptionDate,
  formatSubscriptionDateTime,
} from '@/types/subscription.types';
import { HistoryEventBadge, RenewalStatusBadge } from './SubscriptionStatusBadge';

const STATUS_COLORS: Record<SubscriptionStatus, string> = {
  ACTIVE: '#10B981',
  PENDING: '#F59E0B',
  EXPIRED: '#64748B',
  CANCELLED: '#EF4444',
};

export interface SubscriptionDistributionWidgetsProps {
  stats?: SubscriptionDashboardStats;
  isLoading: boolean;
}

export function SubscriptionDistributionWidgets({
  stats,
  isLoading,
}: SubscriptionDistributionWidgetsProps) {
  const distribution = stats?.statusDistribution ?? [];
  const hasChartData = distribution.some((item) => item.count > 0);
  const renewals = stats?.upcomingRenewalsPreview ?? [];
  const activities = stats?.recentActivities ?? [];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="h-72 rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 animate-pulse space-y-3"
          >
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-48 w-full rounded-xl bg-slate-100" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Status Distribution */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <PieChartIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#000000]">Status Distribution</h3>
              <p className="text-xs text-slate-600">Breakdown across lifecycle states</p>
            </div>
          </div>
        </div>

        {hasChartData ? (
          <div className="flex-1 flex flex-col justify-between gap-3">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distribution.filter((d) => d.count > 0)}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={70}
                    paddingAngle={3}
                  >
                    {distribution
                      .filter((d) => d.count > 0)
                      .map((entry) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[entry.status]} />
                      ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value)} subscriptions`,
                      String(name),
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {distribution.map((item) => (
                <div
                  key={item.status}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <span className="flex items-center gap-1.5 font-medium text-[#000000]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: STATUS_COLORS[item.status] }}
                    />
                    {item.label}
                  </span>
                  <span className="font-bold text-[#000000] tabular-nums">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
            <p className="text-sm font-semibold text-[#000000]">No subscription data yet</p>
            <p className="text-xs text-slate-600 mt-1">
              Create your first subscription to view lifecycle distribution.
            </p>
          </div>
        )}
      </section>

      {/* Upcoming Renewals Overview */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#000000]">Upcoming Renewals</h3>
              <p className="text-xs text-slate-600">Next 30 days schedule</p>
            </div>
          </div>
          <Link
            href="/dashboard/admin/subscriptions/renewals"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            <span>View all</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {renewals.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
            <p className="text-sm font-semibold text-[#000000]">No renewals due soon</p>
            <p className="text-xs text-slate-600 mt-1">
              Active subscriptions renewing within 30 days will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 flex-1">
            {renewals.map((item) => (
              <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/dashboard/admin/subscriptions/${item.id}`}
                    className="text-xs font-semibold text-[#000000] hover:text-[#2563EB] truncate block"
                  >
                    {item.businessName}
                  </Link>
                  <p className="text-[11px] text-slate-600 truncate">
                    {item.planName} &middot; {formatSubscriptionDate(item.upcomingRenewalDate)}
                  </p>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <p className="text-xs font-bold text-[#000000] tabular-nums">
                    {formatMoney(item.renewalAmount, item.currency)}
                  </p>
                  <RenewalStatusBadge status={item.renewalStatus} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent Subscription Activities */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <History className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#000000]">Recent Activities</h3>
              <p className="text-xs text-slate-600">Latest lifecycle events</p>
            </div>
          </div>
          <Link
            href="/dashboard/admin/subscriptions/history"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            <span>View all</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {activities.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
            <p className="text-sm font-semibold text-[#000000]">No recent activity</p>
            <p className="text-xs text-slate-600 mt-1">
              Subscription events such as creations, upgrades, and cancellations appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-64">
            {activities.map((activity) => (
              <li key={activity.id} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <HistoryEventBadge eventType={activity.eventType} />
                  <span className="text-[11px] text-slate-500 whitespace-nowrap">
                    {formatSubscriptionDateTime(activity.eventDate)}
                  </span>
                </div>
                <p className="text-xs text-[#000000] line-clamp-2">{activity.description}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

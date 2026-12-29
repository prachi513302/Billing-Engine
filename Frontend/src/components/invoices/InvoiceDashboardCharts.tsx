'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  History,
  PieChart as PieChartIcon,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  InvoiceDashboardRecent,
  InvoiceDashboardStats,
  InvoiceRevenuePoint,
  InvoiceStatus,
} from '@/types/invoice.types';
import {
  formatInvoiceDate,
  formatInvoiceDateTime,
  formatInvoiceMoney,
} from '@/types/invoice.types';
import { InvoiceEventBadge, InvoiceStatusBadge } from './InvoiceStatusBadge';

const STATUS_COLORS: Record<InvoiceStatus, string> = {
  PAID: '#10B981',
  UNPAID: '#F59E0B',
  PARTIALLY_PAID: '#D97706',
  OVERDUE: '#EF4444',
  DRAFT: '#64748B',
  ISSUED: '#2563EB',
  CANCELLED: '#DC2626',
};

export function InvoiceDashboardCharts({
  stats,
  revenue,
  recent,
  isLoading,
}: {
  stats?: InvoiceDashboardStats;
  revenue?: InvoiceRevenuePoint[];
  recent?: InvoiceDashboardRecent;
  isLoading: boolean;
}) {
  const cur = stats?.currency ?? 'INR';
  const dist = (stats?.statusDistribution ?? []).filter((d) => d.count > 0);
  const revData = revenue ?? [];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-80 rounded-2xl bg-slate-100 animate-pulse" />
        <div className="h-80 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Monthly Revenue Chart */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]">
          <div className="flex items-center gap-2 mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#000000]">Monthly Invoice Revenue</h3>
              <p className="text-xs text-slate-600">Invoiced vs collected amounts (12 months)</p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatInvoiceMoney(Number(value), cur),
                    String(name),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="invoiced" name="Invoiced" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overdue" name="Overdue" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Status Distribution Chart */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <PieChartIcon className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#000000]">Status Distribution</h3>
              <p className="text-xs text-slate-600">Invoices by lifecycle state</p>
            </div>
          </div>

          {dist.length > 0 ? (
            <div className="flex-1 flex flex-col justify-between gap-2">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dist}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {dist.map((entry) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[entry.status]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: unknown, name: unknown) => [`${Number(val)}`, String(name)]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {(stats?.statusDistribution ?? []).map((item) => (
                  <div
                    key={item.status}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1 border border-slate-100"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: STATUS_COLORS[item.status] }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-bold tabular-nums">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-center py-8 text-xs text-slate-500">
              No invoices created yet.
            </div>
          )}
        </section>
      </div>

      {/* Upcoming Due / Overdue / Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
          <h3 className="text-sm font-bold text-[#000000] flex items-center gap-2 mb-3">
            <Clock className="h-4 w-4 text-amber-600" />
            Upcoming Due Dates
          </h3>
          {(recent?.upcomingDueDates ?? []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No invoices due in next 15 days.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {(recent?.upcomingDueDates ?? []).map((inv) => (
                <li key={inv.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/admin/invoices/${inv.id}`}
                      className="font-mono font-semibold text-[#2563EB] hover:underline"
                    >
                      {inv.invoiceNumber}
                    </Link>
                    <p className="text-slate-600 truncate">{inv.businessName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold tabular-nums">
                      {formatInvoiceMoney(inv.balanceDue, inv.currency)}
                    </p>
                    <p className="text-[11px] text-slate-500">Due {formatInvoiceDate(inv.dueDate)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
          <h3 className="text-sm font-bold text-[#000000] flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            Overdue Summary
          </h3>
          {(recent?.overdueSummary ?? []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No overdue invoices.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {(recent?.overdueSummary ?? []).map((inv) => (
                <li key={inv.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/admin/invoices/${inv.id}`}
                      className="font-mono font-semibold text-red-600 hover:underline"
                    >
                      {inv.invoiceNumber}
                    </Link>
                    <p className="text-slate-600 truncate">{inv.businessName}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-red-700 tabular-nums">
                      {formatInvoiceMoney(inv.balanceDue, inv.currency)}
                    </p>
                    <p className="text-[11px] text-red-600">{inv.daysOverdue}d overdue</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#000000] flex items-center gap-2">
              <History className="h-4 w-4 text-[#2563EB]" />
              Recent Activities
            </h3>
            <Link
              href="/dashboard/admin/invoices/history"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              View all
            </Link>
          </div>
          {(recent?.recentActivities ?? []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No invoice activity yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {(recent?.recentActivities ?? []).map((act) => (
                <li key={act.id} className="py-2 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <InvoiceEventBadge eventType={act.eventType} />
                    <span className="text-[10px] text-slate-500">
                      {formatInvoiceDateTime(act.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-700 line-clamp-2">{act.description}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Invoices quick row */}
      {(recent?.recentInvoices ?? []).length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)]">
          <h3 className="text-sm font-bold text-[#000000] mb-3">Recent Invoices</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(recent?.recentInvoices ?? []).slice(0, 6).map((inv) => (
              <Link
                key={inv.id}
                href={`/dashboard/admin/invoices/${inv.id}`}
                className="rounded-xl border border-slate-200 p-3 hover:border-[#93C5FD] hover:bg-[#EFF6FF]/40 transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-[#2563EB] truncate">
                    {inv.invoiceNumber}
                  </p>
                  <p className="text-xs font-semibold text-[#000000] truncate">{inv.businessName}</p>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <p className="text-xs font-bold tabular-nums">
                    {formatInvoiceMoney(inv.totalAmount, inv.currency)}
                  </p>
                  <InvoiceStatusBadge status={inv.effectiveStatus} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

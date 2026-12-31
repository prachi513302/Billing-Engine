'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CreditCard,
  FileText,
  Loader2,
  Repeat,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useCustomerDashboard } from '@/hooks/customer/useCustomerPortal';
import {
  formatCustomerDate,
  formatCustomerMoney,
  formatStatusLabel,
  getStatusBadgeClasses,
} from './customer-format';

function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  href,
}: {
  label: string;
  value: string;
  subtext: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}) {
  return (
    <Link href={href} className="group block focus-visible:outline-none">
      <Card className="h-full p-5 transition-all hover:border-[#93C5FD] hover:shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{subtext}</p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] transition-colors group-hover:bg-[#2563EB] group-hover:text-white">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
      </Card>
    </Link>
  );
}

export function CustomerDashboardContent() {
  const user = useAuthStore((s) => s.user);
  const query = useCustomerDashboard();
  const data = query.data;

  const firstName = user?.fullName.trim().split(/\s+/)[0] || 'there';

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl border border-[#DBEAFE] bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              Customer Portal
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">Welcome back, {firstName}</h2>
            <p className="mt-1.5 text-sm text-blue-100 max-w-xl">
              Manage your subscriptions, review payment history, download invoices, and update your
              account settings from one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/dashboard/customer/payments"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#1E3A8A] shadow-sm transition-colors hover:bg-blue-50"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>View Payments</span>
            </Link>
            <Link
              href="/dashboard/customer/settings"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20"
            >
              <span>Account Settings</span>
            </Link>
          </div>
        </div>
      </div>

      {query.isError ? (
        <div className="space-y-3">
          <Alert variant="error">{extractAuthError(query.error).message}</Alert>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.isLoading || !data ? (
        <div className="flex flex-col items-center justify-center py-16 gap-2" role="status">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
          <p className="text-xs text-slate-500">Loading your dashboard...</p>
        </div>
      ) : (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Spent"
              value={formatCustomerMoney(data.stats.totalSpent, data.stats.currency)}
              subtext={`${data.stats.successfulPayments} successful payment${data.stats.successfulPayments === 1 ? '' : 's'}`}
              icon={Wallet}
              href="/dashboard/customer/payments"
            />
            <StatCard
              label="Active Subscriptions"
              value={String(data.stats.activeSubscriptions)}
              subtext={
                data.stats.activeTrials > 0
                  ? `${data.stats.activeTrials} active free trial${data.stats.activeTrials === 1 ? '' : 's'}`
                  : 'Currently active plans'
              }
              icon={Repeat}
              href="/dashboard/customer/subscriptions"
            />
            <StatCard
              label="Payments"
              value={String(data.stats.totalPayments)}
              subtext="Total recorded transactions"
              icon={CreditCard}
              href="/dashboard/customer/payments"
            />
            <StatCard
              label="Invoices & Receipts"
              value={String(data.stats.totalInvoices)}
              subtext={
                data.stats.pendingInvoices > 0
                  ? `${data.stats.pendingInvoices} pending payment`
                  : 'All invoices settled'
              }
              icon={FileText}
              href="/dashboard/customer/invoices"
            />
          </div>

          {/* Two-column activity grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Active Subscriptions */}
            <Card className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Active Subscriptions</h3>
                  <p className="text-xs text-slate-500">Your current plans and free trials</p>
                </div>
                <Link
                  href="/dashboard/customer/subscriptions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {data.activeSubscriptions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-slate-700">No active subscriptions</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Your active plans and free trials will appear here once started.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.activeSubscriptions.map((sub) => (
                    <li
                      key={`${sub.source}-${sub.id}`}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{sub.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {sub.businessName}
                          {sub.endsAt ? ` · Ends ${formatCustomerDate(sub.endsAt)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-slate-900 tabular-nums">
                          {sub.type === 'FREE_TRIAL'
                            ? 'Free'
                            : formatCustomerMoney(sub.amount, sub.currency)}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                            getStatusBadgeClasses(sub.status),
                          )}
                        >
                          {formatStatusLabel(sub.status)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Recent Payments */}
            <Card className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Recent Payments</h3>
                  <p className="text-xs text-slate-500">Latest billing transactions</p>
                </div>
                <Link
                  href="/dashboard/customer/payments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {data.recentPayments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
                  <CreditCard className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-slate-700">No payments yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    When you purchase a plan or service, transactions will show up here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.recentPayments.map((payment) => (
                    <li
                      key={payment.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {payment.offeringName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {payment.businessName} ·{' '}
                          {formatCustomerDate(payment.paidAt ?? payment.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-slate-900 tabular-nums">
                          {formatCustomerMoney(payment.amount, payment.currency)}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                            getStatusBadgeClasses(payment.status),
                          )}
                        >
                          {formatStatusLabel(payment.status)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Recent Invoices */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Recent Invoices & Receipts</h3>
                <p className="text-xs text-slate-500">Billing documents available for your account</p>
              </div>
              <Link
                href="/dashboard/customer/invoices"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {data.recentInvoices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
                <FileText className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-slate-700">No invoices yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Paid receipts and subscription invoices will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4 font-semibold">Number</th>
                      <th className="py-2.5 px-4 font-semibold">Description</th>
                      <th className="py-2.5 px-4 font-semibold">Business</th>
                      <th className="py-2.5 px-4 font-semibold">Date</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                      <th className="py-2.5 pl-4 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentInvoices.map((inv) => (
                      <tr key={`${inv.source}-${inv.id}`}>
                        <td className="py-3 pr-4 font-semibold text-slate-900">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{inv.description}</td>
                        <td className="py-3 px-4 text-slate-600">{inv.businessName}</td>
                        <td className="py-3 px-4 text-slate-600">
                          {formatCustomerDate(inv.issuedAt)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCustomerMoney(inv.totalAmount, inv.currency)}
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                              getStatusBadgeClasses(inv.status),
                            )}
                          >
                            {formatStatusLabel(inv.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

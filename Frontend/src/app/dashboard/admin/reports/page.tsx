'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CreditCard,
  FileText,
  IndianRupee,
  Repeat,
  TrendingUp,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { ReportHeader } from '@/components/reports/ReportHeader';
import { StatCard } from '@/components/reports/StatCard';
import {
  useInvoiceReport,
  usePaymentReport,
  useRevenueReport,
  useSalesReport,
  useSubscriptionReport,
} from '@/hooks/useReports';
import { formatReportCurrency } from '@/types/report.types';

const REPORT_CARDS = [
  {
    href: '/dashboard/admin/reports/sales',
    title: 'Sales Reports',
    description:
      'Track invoiced sales, daily/monthly trends, growth %, and breakdowns by business, customer, and product/service.',
    icon: TrendingUp,
    accent: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
  },
  {
    href: '/dashboard/admin/reports/revenue',
    title: 'Revenue Reports',
    description:
      'Monitor verified collected revenue, separate subscription vs invoice collections, refunds, and payment methods.',
    icon: IndianRupee,
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    href: '/dashboard/admin/reports/invoices',
    title: 'Invoice Reports',
    description:
      'Analyze paid, unpaid, partially paid, overdue, draft, and cancelled invoices with full payment balances.',
    icon: FileText,
    accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    href: '/dashboard/admin/reports/payments',
    title: 'Payment Reports',
    description:
      'Review all payment transactions, success rates, failed/pending counts, refunds, and reference IDs.',
    icon: CreditCard,
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    href: '/dashboard/admin/reports/subscriptions',
    title: 'Subscription Reports',
    description:
      'Track customer and business tenant subscriptions, trials, renewals, cancellations, and plan distribution.',
    icon: Repeat,
    accent: 'bg-sky-50 text-sky-700 border-sky-200',
  },
];

function ReportsOverviewContent({ isAuthorized }: { isAuthorized: boolean }) {
  const salesQuery = useSalesReport({ page: 1, limit: 1 }, isAuthorized);
  const revenueQuery = useRevenueReport({ page: 1, limit: 1 }, isAuthorized);
  const invoiceQuery = useInvoiceReport({ page: 1, limit: 1 }, isAuthorized);
  const paymentQuery = usePaymentReport({ page: 1, limit: 1 }, isAuthorized);
  const subscriptionQuery = useSubscriptionReport({ page: 1, limit: 1 }, isAuthorized);

  return (
    <div className="space-y-6">
      <ReportHeader
        title="Reports & Analytics"
        description="Real-time PostgreSQL reporting across sales, collected revenue, invoices, payments, and subscriptions — with PDF, Excel, and CSV exports."
      />

      {/* Quick Platform KPI Snapshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="Total Sales"
          value={formatReportCurrency(salesQuery.data?.summary.totalSales ?? 0)}
          trend={salesQuery.data?.summary.salesGrowthPercentage}
          subtitle={`${salesQuery.data?.summary.invoiceCount ?? 0} billed invoices`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="blue"
          isLoading={salesQuery.isLoading}
        />
        <StatCard
          label="Collected Revenue"
          value={formatReportCurrency(revenueQuery.data?.summary.totalCollectedRevenue ?? 0)}
          trend={revenueQuery.data?.summary.revenueGrowthPercentage}
          subtitle="Verified successful"
          icon={<IndianRupee className="h-5 w-5" />}
          accent="emerald"
          isLoading={revenueQuery.isLoading}
        />
        <StatCard
          label="Outstanding"
          value={formatReportCurrency(invoiceQuery.data?.summary.totalOutstandingAmount ?? 0)}
          subtitle={`${invoiceQuery.data?.summary.overdueInvoices ?? 0} overdue`}
          icon={<FileText className="h-5 w-5" />}
          accent="amber"
          isLoading={invoiceQuery.isLoading}
        />
        <StatCard
          label="Success Rate"
          value={`${paymentQuery.data?.summary.paymentSuccessRate ?? 0}%`}
          subtitle={`${paymentQuery.data?.summary.totalTransactions ?? 0} transactions`}
          icon={<CreditCard className="h-5 w-5" />}
          accent="indigo"
          isLoading={paymentQuery.isLoading}
        />
        <StatCard
          label="Active Subs"
          value={subscriptionQuery.data?.summary.activeSubscriptions ?? 0}
          trend={subscriptionQuery.data?.summary.subscriptionGrowthPercentage}
          subtitle={`${subscriptionQuery.data?.summary.upcomingRenewals ?? 0} renewing in 30d`}
          icon={<Repeat className="h-5 w-5" />}
          accent="blue"
          isLoading={subscriptionQuery.isLoading}
        />
      </div>

      {/* Report Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {REPORT_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] transition-all hover:border-[#2563EB]/60 hover:shadow-[0_10px_28px_-12px_rgba(37,99,235,0.2)]"
            >
              <div className="space-y-4">
                <span
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${card.accent}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                    {card.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                <span>Open Report</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function ReportsOverviewPage() {
  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <ReportsOverviewContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

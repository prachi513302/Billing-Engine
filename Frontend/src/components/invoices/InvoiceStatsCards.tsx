'use client';

import React from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileEdit,
  FileText,
  IndianRupee,
  Split,
} from 'lucide-react';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import type { InvoiceDashboardStats } from '@/types/invoice.types';
import { formatInvoiceMoney } from '@/types/invoice.types';

export interface InvoiceStatsCardsProps {
  stats?: InvoiceDashboardStats;
  isLoading: boolean;
}

export function InvoiceStatsCards({ stats, isLoading }: InvoiceStatsCardsProps) {
  const cur = stats?.currency ?? 'INR';
  return (
    <section
      aria-label="Invoice Dashboard Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      <StatCard
        title="Total Invoices"
        value={stats ? stats.totalInvoices.toLocaleString('en-IN') : '0'}
        description="Platform billing invoices"
        icon={<FileText className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />
      <StatCard
        title="Total Invoice Amount"
        value={stats ? formatInvoiceMoney(stats.totalInvoiceAmount, cur) : '₹0'}
        description="Excludes cancelled invoices"
        icon={<IndianRupee className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />
      <StatCard
        title="Paid Amount"
        value={stats ? formatInvoiceMoney(stats.paidAmount, cur) : '₹0'}
        description={`${stats?.paidInvoices ?? 0} fully paid invoice(s)`}
        icon={<CheckCircle2 className="h-5 w-5" />}
        tone="green"
        isLoading={isLoading}
      />
      <StatCard
        title="Unpaid Amount"
        value={stats ? formatInvoiceMoney(stats.unpaidAmount, cur) : '₹0'}
        description={`${stats?.unpaidInvoices ?? 0} invoice(s) with balance`}
        icon={<Clock className="h-5 w-5" />}
        tone="orange"
        isLoading={isLoading}
      />
      <StatCard
        title="Overdue Amount"
        value={stats ? formatInvoiceMoney(stats.overdueAmount, cur) : '₹0'}
        description={`${stats?.overdueInvoices ?? 0} past due date`}
        icon={<AlertTriangle className="h-5 w-5" />}
        tone="red"
        isLoading={isLoading}
      />
      <StatCard
        title="Draft Invoices"
        value={stats ? stats.draftInvoices.toLocaleString('en-IN') : '0'}
        description="Pending finalization & issue"
        icon={<FileEdit className="h-5 w-5" />}
        tone="slate"
        isLoading={isLoading}
      />
      <StatCard
        title="Partially Paid Invoices"
        value={stats ? stats.partiallyPaidInvoices.toLocaleString('en-IN') : '0'}
        description="Awaiting remaining balance"
        icon={<Split className="h-5 w-5" />}
        tone="orange"
        isLoading={isLoading}
      />
      <StatCard
        title="Cancelled Invoices"
        value={stats ? stats.cancelledInvoices.toLocaleString('en-IN') : '0'}
        description="Retained for audit records"
        icon={<Ban className="h-5 w-5" />}
        tone="red"
        isLoading={isLoading}
      />
    </section>
  );
}

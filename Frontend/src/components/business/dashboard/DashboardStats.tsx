'use client';

import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Users,
  Wallet,
} from 'lucide-react';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import type { BusinessDashboardOverview } from '@/types/business/dashboard.types';
import { formatCount, formatCurrency } from '@/utils/business/format';

export interface DashboardStatsProps {
  data?: BusinessDashboardOverview;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function DashboardStats({
  data,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: DashboardStatsProps) {
  const currency = data?.currency ?? 'INR';

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
          <span>{errorMessage || 'Failed to load dashboard statistics.'}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Business Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
    >
      <StatCard
        title="Total Revenue"
        value={data ? formatCurrency(data.totalRevenue, currency, 0) : formatCurrency(0, currency, 0)}
        description="Net collected revenue from successful payments"
        icon={<Wallet className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Total Invoices"
        value={data ? formatCount(data.totalInvoices, currency) : '0'}
        description="All invoices created for your business"
        icon={<FileText className="h-5 w-5" />}
        tone="slate"
        isLoading={isLoading}
      />

      <StatCard
        title="Paid Invoices"
        value={data ? formatCount(data.paidInvoices, currency) : '0'}
        description="Invoices settled in full"
        icon={<CheckCircle2 className="h-5 w-5" />}
        tone="green"
        statusIndicator={
          data && data.totalInvoices > 0
            ? `${Math.round((data.paidInvoices / data.totalInvoices) * 100)}% paid`
            : undefined
        }
        isLoading={isLoading}
      />

      <StatCard
        title="Pending Invoices"
        value={data ? formatCount(data.pendingInvoices, currency) : '0'}
        description="Open invoices awaiting payment"
        icon={<Clock className="h-5 w-5" />}
        tone="orange"
        isLoading={isLoading}
      />

      <StatCard
        title="Overdue Invoices"
        value={data ? formatCount(data.overdueInvoices, currency) : '0'}
        description="Unpaid invoices past their due date"
        icon={<AlertTriangle className="h-5 w-5" />}
        tone="red"
        statusIndicator={
          data && data.overdueInvoices > 0 ? 'Action needed' : undefined
        }
        isLoading={isLoading}
      />

      <StatCard
        title="Total Customers"
        value={data ? formatCount(data.totalCustomers, currency) : '0'}
        description="Active customer profiles linked to workspace"
        icon={<Users className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />
    </section>
  );
}

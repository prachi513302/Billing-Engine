'use client';

import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  IndianRupee,
  Layers,
  Repeat,
  Wallet,
} from 'lucide-react';
import type { DashboardOverview } from '@/types/admin-dashboard.types';
import { formatINR } from '@/types/admin-dashboard.types';
import { StatCard } from './StatCard';

export interface DashboardStatsProps {
  data?: DashboardOverview;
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
    <section aria-label="Platform Statistics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <StatCard
        title="Total Businesses"
        value={data ? data.totalBusinesses.toLocaleString('en-IN') : '0'}
        description="Registered business tenants on BillSphere"
        icon={<Building2 className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Active Businesses"
        value={data ? data.activeBusinesses.toLocaleString('en-IN') : '0'}
        description="Businesses currently active on the platform"
        icon={<CheckCircle2 className="h-5 w-5" />}
        tone="green"
        statusIndicator="Active status"
        isLoading={isLoading}
      />

      <StatCard
        title="Total Subscriptions"
        value={data ? data.totalSubscriptions.toLocaleString('en-IN') : '0'}
        description="All subscriptions created across tenants"
        icon={<Layers className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Active Subscriptions"
        value={data ? data.activeSubscriptions.toLocaleString('en-IN') : '0'}
        description="Currently billed active subscriptions"
        icon={<Repeat className="h-5 w-5" />}
        tone="green"
        isLoading={isLoading}
      />

      <StatCard
        title="Monthly Recurring Revenue"
        value={data ? formatINR(data.monthlyRecurringRevenue) : '₹0'}
        description="Normalized monthly recurring revenue (MRR)"
        icon={<IndianRupee className="h-5 w-5" />}
        tone="blue"
        isLoading={isLoading}
      />

      <StatCard
        title="Total Revenue"
        value={data ? formatINR(data.totalRevenue) : '₹0'}
        description="Successfully collected platform revenue"
        icon={<Wallet className="h-5 w-5" />}
        tone="green"
        isLoading={isLoading}
      />

      <StatCard
        title="Pending Payments"
        value={data ? data.pendingPayments.toLocaleString('en-IN') : '0'}
        description="Transactions awaiting confirmation"
        icon={<Clock className="h-5 w-5" />}
        tone="orange"
        isLoading={isLoading}
      />

      <StatCard
        title="Failed Payments"
        value={data ? data.failedPayments.toLocaleString('en-IN') : '0'}
        description="Transactions that failed processing"
        icon={<AlertTriangle className="h-5 w-5" />}
        tone="red"
        isLoading={isLoading}
      />
    </section>
  );
}

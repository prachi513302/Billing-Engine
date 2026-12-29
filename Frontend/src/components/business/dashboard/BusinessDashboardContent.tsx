'use client';

import React, { useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  useBusinessAnalytics,
  useBusinessOverview,
  useBusinessRecentActivity,
  useBusinessSubscription,
} from '@/hooks/business/useDashboard';
import {
  DASHBOARD_PERIOD_OPTIONS,
  type DashboardPeriod,
  type DateRangeFilter,
} from '@/types/business/dashboard.types';
import { getCurrencySymbol } from '@/utils/business/format';
import { DashboardStats } from './DashboardStats';
import { InvoiceGenerationChart } from './InvoiceGenerationChart';
import { InvoiceOverview } from './InvoiceOverview';
import { PaymentOverview } from './PaymentOverview';
import { RecentCustomerActivity } from './RecentCustomerActivity';
import { RecentInvoices } from './RecentInvoices';
import { RecentPayments } from './RecentPayments';
import { RevenueChart } from './RevenueChart';
import { SubscriptionCard } from './SubscriptionCard';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDaysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export function BusinessDashboardContent() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthorized = Boolean(user && accessToken && user.accountType === 'BUSINESS');

  const [filter, setFilter] = useState<DateRangeFilter>({ period: '6months' });
  const [showCustomDates, setShowCustomDates] = useState(false);
  const [customStart, setCustomStart] = useState<string>(() => getDaysAgoIso(30));
  const [customEnd, setCustomEnd] = useState<string>(() => getTodayIso());
  const [customError, setCustomError] = useState<string | null>(null);

  const overviewQuery = useBusinessOverview(isAuthorized);
  const analyticsQuery = useBusinessAnalytics(filter, isAuthorized);
  const recentActivityQuery = useBusinessRecentActivity(8, isAuthorized);
  const subscriptionQuery = useBusinessSubscription(isAuthorized);

  const currency =
    overviewQuery.data?.currency ??
    analyticsQuery.data?.currency ??
    recentActivityQuery.data?.currency ??
    'INR';

  const handlePresetClick = (period: DashboardPeriod) => {
    setCustomError(null);
    if (period === 'custom') {
      setShowCustomDates((prev) => !prev);
      return;
    }
    setShowCustomDates(false);
    setFilter({ period });
  };

  const handleApplyCustomRange = (event: React.FormEvent) => {
    event.preventDefault();
    if (!customStart || !customEnd) {
      setCustomError('Please select both start and end dates.');
      return;
    }
    const startMs = new Date(`${customStart}T00:00:00.000Z`).getTime();
    const endMs = new Date(`${customEnd}T23:59:59.999Z`).getTime();
    if (endMs < startMs) {
      setCustomError('End date must be on or after start date.');
      return;
    }
    if ((endMs - startMs) / (1000 * 60 * 60 * 24) > 367) {
      setCustomError('Date range cannot exceed 366 days.');
      return;
    }
    setCustomError(null);
    setFilter({ period: 'custom', startDate: customStart, endDate: customEnd });
  };

  const analytics = analyticsQuery.data;
  const activity = recentActivityQuery.data;

  return (
    <div className="space-y-6">
      {/* Welcome & Date Range Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#000000]">
            Welcome back, {user?.fullName ?? 'Business Owner'}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            {user?.business?.name
              ? `Monitor billing, invoices, payments, and customers for ${user.business.name}.`
              : 'Monitor your billing operations, invoices, payments, and customers in real time.'}
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-2">
          <p className="text-xs font-medium text-slate-500">
            Configured Currency:{' '}
            <span className="font-semibold text-[#000000]">
              {currency} ({getCurrencySymbol(currency)})
            </span>
          </p>

          <div
            role="group"
            aria-label="Analytics date range filter"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-[#FFFFFF] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            {DASHBOARD_PERIOD_OPTIONS.map((option) => {
              const active = filter.period === option.value && !showCustomDates;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handlePresetClick(option.value)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap',
                    active
                      ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                      : 'text-slate-700 hover:bg-[#EFF6FF] hover:text-[#2563EB]',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handlePresetClick('custom')}
              aria-pressed={filter.period === 'custom' || showCustomDates}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap',
                filter.period === 'custom' || showCustomDates
                  ? 'bg-[#2563EB] text-[#FFFFFF] shadow-sm'
                  : 'text-slate-700 hover:bg-[#EFF6FF] hover:text-[#2563EB]',
              )}
            >
              <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
              Custom
            </button>
          </div>
        </div>
      </div>

      {/* Custom Date Range Picker Bar */}
      {showCustomDates && (
        <form
          onSubmit={handleApplyCustomRange}
          className="flex flex-col sm:flex-row sm:items-end gap-3 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4"
        >
          <div className="flex-1 min-w-[160px]">
            <label
              htmlFor="dashboard-start-date"
              className="block text-[11px] font-semibold text-slate-700 mb-1"
            >
              Start Date
            </label>
            <input
              id="dashboard-start-date"
              type="date"
              value={customStart}
              max={customEnd || getTodayIso()}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 py-2 text-xs text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label
              htmlFor="dashboard-end-date"
              className="block text-[11px] font-semibold text-slate-700 mb-1"
            >
              End Date
            </label>
            <input
              id="dashboard-end-date"
              type="date"
              value={customEnd}
              min={customStart}
              max={getTodayIso()}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 py-2 text-xs text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] transition-colors"
            >
              Apply Range
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCustomDates(false);
                setCustomError(null);
              }}
              className="rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
          {customError && (
            <p role="alert" className="text-xs font-medium text-red-600 sm:ml-2">
              {customError}
            </p>
          )}
        </form>
      )}

      {/* 6 KPI Statistics Cards */}
      <DashboardStats
        data={overviewQuery.data}
        isLoading={overviewQuery.isLoading}
        isError={overviewQuery.isError}
        errorMessage={
          overviewQuery.error ? extractAuthError(overviewQuery.error).message : undefined
        }
        onRetry={() => void overviewQuery.refetch()}
      />

      {/* Charts Row 1: Revenue Line Chart + Invoice Status Donut Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 min-w-0">
          <RevenueChart
            points={analytics?.revenueTrend ?? []}
            totalRevenue={analytics?.totalRevenueInPeriod ?? 0}
            currency={currency}
            granularity={analytics?.granularity ?? 'month'}
            isLoading={analyticsQuery.isLoading}
            isError={analyticsQuery.isError}
            errorMessage={
              analyticsQuery.error ? extractAuthError(analyticsQuery.error).message : undefined
            }
            onRetry={() => void analyticsQuery.refetch()}
          />
        </div>
        <div className="xl:col-span-1 min-w-0">
          <InvoiceOverview
            total={analytics?.invoiceStatus.total ?? 0}
            items={analytics?.invoiceStatus.items ?? []}
            currency={currency}
            isLoading={analyticsQuery.isLoading}
            isError={analyticsQuery.isError}
            errorMessage={
              analyticsQuery.error ? extractAuthError(analyticsQuery.error).message : undefined
            }
            onRetry={() => void analyticsQuery.refetch()}
          />
        </div>
      </div>

      {/* Charts Row 2: Monthly Invoice Generation Bar Chart + Payment Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="min-w-0">
          <InvoiceGenerationChart
            points={analytics?.invoiceGeneration ?? []}
            granularity={analytics?.granularity ?? 'month'}
            isLoading={analyticsQuery.isLoading}
            isError={analyticsQuery.isError}
            errorMessage={
              analyticsQuery.error ? extractAuthError(analyticsQuery.error).message : undefined
            }
            onRetry={() => void analyticsQuery.refetch()}
          />
        </div>
        <div className="min-w-0">
          <PaymentOverview
            totalTransactions={analytics?.paymentOverview.totalTransactions ?? 0}
            totalCollected={analytics?.paymentOverview.totalCollected ?? 0}
            statusBreakdown={analytics?.paymentOverview.statusBreakdown ?? []}
            trend={analytics?.paymentOverview.trend ?? []}
            currency={currency}
            isLoading={analyticsQuery.isLoading}
            isError={analyticsQuery.isError}
            errorMessage={
              analyticsQuery.error ? extractAuthError(analyticsQuery.error).message : undefined
            }
            onRetry={() => void analyticsQuery.refetch()}
          />
        </div>
      </div>

      {/* Subscription Info + Recent Customer Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 min-w-0">
          <SubscriptionCard
            subscription={subscriptionQuery.data}
            isLoading={subscriptionQuery.isLoading}
            isError={subscriptionQuery.isError}
            errorMessage={
              subscriptionQuery.error
                ? extractAuthError(subscriptionQuery.error).message
                : undefined
            }
            onRetry={() => void subscriptionQuery.refetch()}
          />
        </div>
        <div className="xl:col-span-1 min-w-0">
          <RecentCustomerActivity
            activities={activity?.recentCustomerActivity ?? []}
            isLoading={recentActivityQuery.isLoading}
            isError={recentActivityQuery.isError}
            errorMessage={
              recentActivityQuery.error
                ? extractAuthError(recentActivityQuery.error).message
                : undefined
            }
            onRetry={() => void recentActivityQuery.refetch()}
          />
        </div>
      </div>

      {/* Recent Invoices Table */}
      <RecentInvoices
        invoices={activity?.recentInvoices ?? []}
        defaultCurrency={currency}
        isLoading={recentActivityQuery.isLoading}
        isError={recentActivityQuery.isError}
        errorMessage={
          recentActivityQuery.error
            ? extractAuthError(recentActivityQuery.error).message
            : undefined
        }
        onRetry={() => void recentActivityQuery.refetch()}
      />

      {/* Recent Payments Table */}
      <RecentPayments
        payments={activity?.recentPayments ?? []}
        defaultCurrency={currency}
        isLoading={recentActivityQuery.isLoading}
        isError={recentActivityQuery.isError}
        errorMessage={
          recentActivityQuery.error
            ? extractAuthError(recentActivityQuery.error).message
            : undefined
        }
        onRetry={() => void recentActivityQuery.refetch()}
      />
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, RotateCcw, Search, X } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { CancelSubscriptionDialog } from '@/components/subscriptions/CancelSubscriptionDialog';
import { CreateSubscriptionDialog } from '@/components/subscriptions/CreateSubscriptionDialog';
import { PlanChangeDialog } from '@/components/subscriptions/PlanChangeDialog';
import { SubscriptionDistributionWidgets } from '@/components/subscriptions/SubscriptionDistributionWidgets';
import { SubscriptionNavTabs } from '@/components/subscriptions/SubscriptionNavTabs';
import { SubscriptionOverviewCards } from '@/components/subscriptions/SubscriptionOverviewCards';
import { SubscriptionTable } from '@/components/subscriptions/SubscriptionTable';
import { useAdminPlans } from '@/hooks/admin/use-admin-plans';
import {
  SUBSCRIPTION_QUERY_KEYS,
  useSubscriptionDashboardStats,
  useSubscriptions,
} from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type {
  BillingCycle,
  SubscriptionStatus,
  SubscriptionSummary,
} from '@/types/subscription.types';

function SubscriptionsOverviewContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'ALL' | SubscriptionStatus>('ALL');
  const [planId, setPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<'ALL' | BillingCycle>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [changeDialog, setChangeDialog] = useState<{
    mode: 'UPGRADE' | 'DOWNGRADE';
    sub: SubscriptionSummary;
  } | null>(null);
  const [cancelSub, setCancelSub] = useState<SubscriptionSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchInput !== search) {
        setSearch(searchInput);
        setPage(1);
      }
    }, 300);
    return () => window.clearTimeout(t);
  }, [search, searchInput]);

  const statsQuery = useSubscriptionDashboardStats(isAuthorized);
  const plansQuery = useAdminPlans({ page: 1, limit: 100 }, isAuthorized);
  const listQuery = useSubscriptions(
    {
      page,
      limit: 10,
      search: search || undefined,
      status,
      planId: planId || undefined,
      billingCycle,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
    isAuthorized,
  );

  const hasFilters = Boolean(
    searchInput.trim() ||
      status !== 'ALL' ||
      planId ||
      billingCycle !== 'ALL' ||
      startDate ||
      endDate,
  );

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatus('ALL');
    setPlanId('');
    setBillingCycle('ALL');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header & CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
            Subscription Management
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Track lifecycles, upcoming renewals, plan upgrades, downgrades, and cancellations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-[#FFFFFF] shadow-sm hover:bg-[#1D4ED8] transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Subscription</span>
        </button>
      </div>

      <SubscriptionNavTabs />

      {/* 6 Overview KPI Cards */}
      <SubscriptionOverviewCards stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      {/* Distribution, Upcoming Renewals & Recent Activity */}
      <SubscriptionDistributionWidgets stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      {/* Filterable Subscription List */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by subscription ID, business, customer, or plan..."
                aria-label="Search subscriptions"
                className="block h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] pl-10 pr-9 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as 'ALL' | SubscriptionStatus);
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PENDING">Pending</option>
                <option value="EXPIRED">Expired</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <select
                value={planId}
                onChange={(e) => {
                  setPlanId(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by plan"
                className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">All Plans</option>
                {(plansQuery.data?.plans ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </select>

              <select
                value={billingCycle}
                onChange={(e) => {
                  setBillingCycle(e.target.value as 'ALL' | BillingCycle);
                  setPage(1);
                }}
                aria-label="Filter by billing cycle"
                className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="ALL">All Billing Cycles</option>
                <option value="MONTHLY">Monthly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#000000]">Start Date Range:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Start date from"
                className="h-9 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs text-[#000000]"
              />
              <span className="text-xs text-slate-500">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Start date to"
                className="h-9 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs text-[#000000]"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#000000] hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Filters
              </button>
            )}
          </div>
        </div>

        <SubscriptionTable
          subscriptions={listQuery.data?.subscriptions ?? []}
          pagination={listQuery.data?.pagination}
          isLoading={listQuery.isLoading}
          isFetching={listQuery.isFetching}
          isError={listQuery.isError}
          errorMessage={listQuery.error ? extractAuthError(listQuery.error).message : undefined}
          onRetry={() => void listQuery.refetch()}
          onPageChange={setPage}
          onUpgrade={(sub) => setChangeDialog({ mode: 'UPGRADE', sub })}
          onDowngrade={(sub) => setChangeDialog({ mode: 'DOWNGRADE', sub })}
          onCancel={(sub) => setCancelSub(sub)}
        />
      </section>

      <CreateSubscriptionDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={showToast}
      />

      <PlanChangeDialog
        open={Boolean(changeDialog)}
        mode={changeDialog?.mode ?? 'UPGRADE'}
        subscription={changeDialog?.sub ?? null}
        onClose={() => setChangeDialog(null)}
        onSuccess={showToast}
      />

      <CancelSubscriptionDialog
        open={Boolean(cancelSub)}
        subscription={cancelSub}
        onClose={() => setCancelSub(null)}
        onSuccess={showToast}
      />
    </div>
  );
}

export default function AdminSubscriptionsPage() {
  const queryClient = useQueryClient();

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <SubscriptionsOverviewContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

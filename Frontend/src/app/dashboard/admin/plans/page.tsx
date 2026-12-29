'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, RotateCcw, Search, X } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { PlanCards } from '@/components/admin/plans/PlanCards';
import { PlanStats } from '@/components/admin/plans/PlanStats';
import { PlanStatusDialog } from '@/components/admin/plans/PlanStatusDialog';
import { PlanTable } from '@/components/admin/plans/PlanTable';
import {
  ADMIN_PLAN_QUERY_KEYS,
  useAdminPlans,
  useUpdatePlanStatus,
} from '@/hooks/admin/use-admin-plans';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  BUSINESS_CATEGORY_OPTIONS,
  type BusinessCategory,
  type Plan,
  type PlanStatus,
} from '@/types/admin/admin-plan.types';

function PlansListContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'ALL_CATEGORIES' | BusinessCategory>('ALL_CATEGORIES');
  const [status, setStatus] = useState<'ALL' | PlanStatus>('ALL');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortKey, setSortKey] = useState<'createdAt:desc' | 'monthlyPrice:asc' | 'monthlyPrice:desc'>(
    'createdAt:desc',
  );

  const [dialogPlan, setDialogPlan] = useState<Plan | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (searchInput !== search) {
        setSearch(searchInput);
        setPage(1);
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [search, searchInput]);

  const [sortBy, sortOrder] = sortKey.split(':') as ['createdAt' | 'monthlyPrice', 'asc' | 'desc'];

  const plansQuery = useAdminPlans(
    {
      page,
      limit: 10,
      search: search || undefined,
      category,
      status,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      sortBy,
      sortOrder,
    },
    isAuthorized,
  );

  const statusMutation = useUpdatePlanStatus();

  const hasFilters = Boolean(
    searchInput.trim() ||
      category !== 'ALL_CATEGORIES' ||
      status !== 'ALL' ||
      minPrice ||
      maxPrice ||
      sortKey !== 'createdAt:desc',
  );

  const handleResetFilters = () => {
    setSearchInput('');
    setSearch('');
    setCategory('ALL_CATEGORIES');
    setStatus('ALL');
    setMinPrice('');
    setMaxPrice('');
    setSortKey('createdAt:desc');
    setPage(1);
  };

  const handleConfirmStatus = async (reason?: string) => {
    if (!dialogPlan) return;
    setDialogError(null);
    const targetStatus: PlanStatus = dialogPlan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    try {
      await statusMutation.mutateAsync({ planId: dialogPlan.id, status: targetStatus, reason });
      setDialogPlan(null);
      setToast(
        targetStatus === 'ACTIVE'
          ? `Plan "${dialogPlan.displayName}" activated.`
          : `Plan "${dialogPlan.displayName}" deactivated. Existing subscriptions continue uninterrupted.`,
      );
      window.setTimeout(() => setToast(null), 5000);
    } catch (err) {
      setDialogError(extractAuthError(err).message);
    }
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

      {/* Heading & CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Plan Management</h2>
          <p className="mt-1 text-sm text-[#000000]">
            Configure subscription plans, pricing tiers, usage limits, and feature entitlements.
          </p>
        </div>

        <Link
          href="/dashboard/admin/plans/create"
          className="inline-flex h-10 w-fit items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-[#FFFFFF] shadow-sm hover:bg-[#1D4ED8] transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Create Plan</span>
        </Link>
      </div>

      {/* 5 Statistics Cards */}
      <PlanStats stats={plansQuery.data?.stats} isLoading={plansQuery.isLoading} />

      {/* Plan Pricing Cards & 25-Service Distribution Matrix */}
      <PlanCards plans={plansQuery.data?.plans ?? []} isLoading={plansQuery.isLoading} />

      {/* Search, Filters & Table */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
            {/* Search */}
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search plans by name..."
                aria-label="Search plans by name"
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
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-[#000000]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as 'ALL_CATEGORIES' | BusinessCategory);
                  setPage(1);
                }}
                aria-label="Filter by category"
                className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="ALL_CATEGORIES">All Business Categories</option>
                {BUSINESS_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as 'ALL' | PlanStatus);
                  setPage(1);
                }}
                aria-label="Filter by plan status"
                className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>

              <select
                value={sortKey}
                onChange={(e) => {
                  setSortKey(
                    e.target.value as
                      | 'createdAt:desc'
                      | 'monthlyPrice:asc'
                      | 'monthlyPrice:desc',
                  );
                  setPage(1);
                }}
                aria-label="Sort plans"
                className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="monthlyPrice:asc">Price: Low to High</option>
                <option value="monthlyPrice:desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#000000]">Monthly Price (₹):</span>
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Min"
                aria-label="Minimum monthly price"
                className="h-9 w-28 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              />
              <span className="text-xs text-[#000000]">to</span>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Max"
                aria-label="Maximum monthly price"
                className="h-9 w-28 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-xs text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-[#000000] hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        <PlanTable
          plans={plansQuery.data?.plans ?? []}
          pagination={plansQuery.data?.pagination}
          isLoading={plansQuery.isLoading}
          isFetching={plansQuery.isFetching}
          isError={plansQuery.isError}
          errorMessage={plansQuery.error ? extractAuthError(plansQuery.error).message : undefined}
          onRetry={() => void plansQuery.refetch()}
          onPageChange={setPage}
          onToggleStatus={(plan) => {
            setDialogError(null);
            setDialogPlan(plan);
          }}
        />
      </section>

      <PlanStatusDialog
        open={Boolean(dialogPlan)}
        plan={dialogPlan}
        targetStatus={dialogPlan?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'}
        isSubmitting={statusMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setDialogPlan(null);
          setDialogError(null);
        }}
        onConfirm={handleConfirmStatus}
      />
    </div>
  );
}

export default function AdminPlansPage() {
  const queryClient = useQueryClient();

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: ADMIN_PLAN_QUERY_KEYS.all });
      }}
    >
      {({ isAuthorized }) => <PlansListContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

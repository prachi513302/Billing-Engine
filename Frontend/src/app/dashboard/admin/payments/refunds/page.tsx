'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, CreditCard, RotateCcw, X } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { apiRequest } from '@/lib/api-client';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { RefundDetails } from './components/RefundDetails';
import { RefundFilters } from './components/RefundFilters';
import { RefundStats } from './components/RefundStats';
import { RefundTable } from './components/RefundTable';
import type {
  RefundFilterValues,
  RefundListItem,
  RefundPagination,
  RefundPlanOption,
  RefundStatsData,
  RefundToast,
} from './types/refund.types';

const DEFAULT_FILTERS: RefundFilterValues = {
  search: '',
  status: 'ALL',
  plan: 'ALL',
  startDate: '',
  endDate: '',
};

function buildQuery(
  filters: RefundFilterValues,
  extra?: { page?: number; limit?: number },
): string {
  const q = new URLSearchParams();
  if (filters.search.trim()) q.set('search', filters.search.trim());
  if (filters.status !== 'ALL') q.set('status', filters.status);
  if (filters.plan !== 'ALL') q.set('plan', filters.plan);
  if (filters.startDate) q.set('startDate', filters.startDate);
  if (filters.endDate) q.set('endDate', filters.endDate);
  if (extra?.page) q.set('page', String(extra.page));
  if (extra?.limit) q.set('limit', String(extra.limit));
  return q.toString();
}

function RefundsContent({ isAuthorized }: { isAuthorized: boolean }) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<RefundFilterValues>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toast, setToast] = useState<RefundToast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const plansQuery = useQuery({
    queryKey: ['admin', 'refunds', 'plan-options'],
    queryFn: async () => {
      const res = await apiRequest<{ plans: RefundPlanOption[] }>(
        '/admin/payments/refunds/options/plans',
        { method: 'GET' },
      );
      return res.data.plans;
    },
    enabled: isAuthorized,
    staleTime: 60 * 1000,
  });

  const statsQuery = useQuery({
    queryKey: ['admin', 'refunds', 'stats', filters],
    queryFn: async () => {
      const qs = buildQuery(filters);
      const res = await apiRequest<{ stats: RefundStatsData }>(
        `/admin/payments/refunds/stats${qs ? `?${qs}` : ''}`,
        { method: 'GET' },
      );
      return res.data.stats;
    },
    enabled: isAuthorized,
    placeholderData: (prev) => prev,
  });

  const listQuery = useQuery({
    queryKey: ['admin', 'refunds', 'list', filters, page],
    queryFn: async () => {
      const qs = buildQuery(filters, { page, limit: 10 });
      const res = await apiRequest<{
        refunds: RefundListItem[];
        pagination: RefundPagination;
      }>(`/admin/payments/refunds?${qs}`, { method: 'GET' });
      return res.data;
    },
    enabled: isAuthorized,
    placeholderData: (prev) => prev,
  });

  const handleFilterChange = useCallback((patch: Partial<RefundFilterValues>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }, []);

  const handleReset = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }, []);

  const handleRefreshAll = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'refunds'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
  }, [queryClient]);

  return (
    <div className="space-y-6">
      {/* Header + Submodule Nav */}
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">Refund Management</h2>
          <p className="mt-1 text-sm text-slate-600">
            Review, approve, reject, and process refund requests for BillSphere business subscription payments.
          </p>
        </div>

        <nav
          aria-label="Payment Management navigation"
          className="flex items-center gap-1.5 w-fit rounded-2xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]"
        >
          <Link
            href="/dashboard/admin/payments/transactions"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-[#EFF6FF] hover:text-[#2563EB]"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            <span>All Transactions</span>
          </Link>
          <Link
            href="/dashboard/admin/payments/refunds"
            aria-current="page"
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FFFFFF] shadow-[0_4px_12px_-4px_rgba(37,99,235,0.45)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Refunds</span>
          </Link>
        </nav>
      </div>

      {/* Toast */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <RefundStats stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      {/* Filters */}
      <RefundFilters
        values={filters}
        plans={plansQuery.data ?? []}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      {/* Table */}
      <RefundTable
        refunds={listQuery.data?.refunds ?? []}
        pagination={listQuery.data?.pagination}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorMessage={listQuery.error ? extractAuthError(listQuery.error).message : undefined}
        onPageChange={setPage}
        onViewDetails={setSelectedId}
        onRetry={() => {
          void listQuery.refetch();
          void statsQuery.refetch();
        }}
      />

      {/* Details & Action Modal */}
      <RefundDetails
        refundId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={handleRefreshAll}
        onNotify={setToast}
      />
    </div>
  );
}

export default function AdminRefundsPage() {
  const queryClient = useQueryClient();

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: ['admin', 'refunds'] });
      }}
    >
      {({ isAuthorized }) => <RefundsContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

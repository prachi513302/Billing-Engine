'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { apiFetchResponse, apiRequest } from '@/lib/api-client';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { TransactionDetails } from './components/TransactionDetails';
import {
  TransactionFilters,
  type PlanOption,
  type TransactionFilterValues,
} from './components/TransactionFilters';
import {
  TransactionStats,
  type TransactionStatsData,
} from './components/TransactionStats';
import {
  TransactionTable,
  type PaginationInfo,
  type TransactionRow,
} from './components/TransactionTable';

const DEFAULT_FILTERS: TransactionFilterValues = {
  search: '',
  status: 'ALL',
  paymentMethod: 'ALL',
  plan: 'ALL',
  startDate: '',
  endDate: '',
  sortBy: 'date',
  sortOrder: 'desc',
};

function buildQuery(
  filters: TransactionFilterValues,
  extra?: { page?: number; limit?: number; format?: 'excel' | 'csv' },
): string {
  const q = new URLSearchParams();
  if (filters.search.trim()) q.set('search', filters.search.trim());
  if (filters.status !== 'ALL') q.set('status', filters.status);
  if (filters.paymentMethod !== 'ALL') q.set('paymentMethod', filters.paymentMethod);
  if (filters.plan !== 'ALL') q.set('plan', filters.plan);
  if (filters.startDate) q.set('startDate', filters.startDate);
  if (filters.endDate) q.set('endDate', filters.endDate);
  q.set('sortBy', filters.sortBy);
  q.set('sortOrder', filters.sortOrder);
  if (extra?.page) q.set('page', String(extra.page));
  if (extra?.limit) q.set('limit', String(extra.limit));
  if (extra?.format) q.set('format', extra.format);
  return q.toString();
}

function AllTransactionsContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [filters, setFilters] = useState<TransactionFilterValues>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState<'excel' | 'csv' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    }
    if (exportOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [exportOpen]);

  const plansQuery = useQuery({
    queryKey: ['admin', 'payments', 'plan-options'],
    queryFn: async () => {
      const res = await apiRequest<{ plans: PlanOption[] }>('/admin/payments/options/plans', {
        method: 'GET',
      });
      return res.data.plans;
    },
    enabled: isAuthorized,
    staleTime: 60 * 1000,
  });

  const statsQuery = useQuery({
    queryKey: ['admin', 'payments', 'stats', filters],
    queryFn: async () => {
      const qs = buildQuery(filters);
      const res = await apiRequest<{ stats: TransactionStatsData }>(
        `/admin/payments/transactions/stats?${qs}`,
        { method: 'GET' },
      );
      return res.data.stats;
    },
    enabled: isAuthorized,
    placeholderData: (prev) => prev,
  });

  const listQuery = useQuery({
    queryKey: ['admin', 'payments', 'transactions', filters, page],
    queryFn: async () => {
      const qs = buildQuery(filters, { page, limit: 10 });
      const res = await apiRequest<{
        transactions: TransactionRow[];
        pagination: PaginationInfo;
      }>(`/admin/payments/transactions?${qs}`, { method: 'GET' });
      return res.data;
    },
    enabled: isAuthorized,
    placeholderData: (prev) => prev,
  });

  const handleFilterChange = useCallback((patch: Partial<TransactionFilterValues>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }, []);

  const handleReset = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }, []);

  const handleExport = async (format: 'excel' | 'csv') => {
    setExportError(null);
    setExporting(format);
    try {
      const qs = buildQuery(filters, { format });
      const res = await apiFetchResponse(`/admin/payments/transactions/export?${qs}`, {
        method: 'GET',
      });

      if (!res.ok) {
        let msg = 'Failed to export transactions.';
        if ((res.headers.get('content-type') ?? '').includes('application/json')) {
          const json = (await res.json()) as { message?: string };
          if (json.message) msg = json.message;
        }
        throw new Error(msg);
      }

      const blob = await res.blob();
      const cd = res.headers.get('content-disposition');
      const match = cd ? /filename="?([^";]+)"?/i.exec(cd) : null;
      const filename =
        match?.[1] ?? `billsphere-subscription-transactions.${format === 'excel' ? 'xlsx' : 'csv'}`;

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setExportOpen(false);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">All Transactions</h2>
            <p className="mt-1 text-sm text-slate-600">
              Track business subscription purchase and renewal payments made to BillSphere.
            </p>
          </div>

          {/* Export Dropdown (Excel & CSV) */}
          <div ref={exportRef} className="relative">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => setExportOpen((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs sm:text-sm font-semibold text-[#FFFFFF] shadow-[0_6px_16px_-6px_rgba(37,99,235,0.55)] transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{exporting ? `Exporting ${exporting.toUpperCase()}...` : 'Export'}</span>
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>

            {exportOpen && (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-2 w-52 rounded-xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={exporting !== null}
                  onClick={() => void handleExport('excel')}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#0F172A] hover:bg-[#EFF6FF]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                  <span>Export Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={exporting !== null}
                  onClick={() => void handleExport('csv')}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#0F172A] hover:bg-[#EFF6FF]"
                >
                  <FileText className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
                {exportError && (
                  <p className="mt-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700">
                    {exportError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <nav
          aria-label="Payment Management navigation"
          className="flex items-center gap-1.5 w-fit rounded-2xl border border-slate-200 bg-[#FFFFFF] p-1.5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]"
        >
          <Link
            href="/dashboard/admin/payments/transactions"
            aria-current="page"
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs sm:text-sm font-semibold text-[#FFFFFF] shadow-[0_4px_12px_-4px_rgba(37,99,235,0.45)]"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            <span>All Transactions</span>
          </Link>
          <Link
            href="/dashboard/admin/payments/refunds"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-[#EFF6FF] hover:text-[#2563EB]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Refunds</span>
          </Link>
        </nav>
      </div>

      {/* Summary Cards */}
      <TransactionStats stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      {/* Filters */}
      <TransactionFilters
        values={filters}
        plans={plansQuery.data ?? []}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      {/* Transactions Table */}
      <TransactionTable
        transactions={listQuery.data?.transactions ?? []}
        pagination={listQuery.data?.pagination}
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        isError={listQuery.isError}
        errorMessage={listQuery.error ? extractAuthError(listQuery.error).message : undefined}
        sortBy={filters.sortBy}
        sortOrder={filters.sortOrder}
        onSort={(col) =>
          handleFilterChange({
            sortBy: col,
            sortOrder: filters.sortBy === col && filters.sortOrder === 'desc' ? 'asc' : 'desc',
          })
        }
        onPageChange={setPage}
        onViewDetails={setSelectedId}
        onRetry={() => {
          void listQuery.refetch();
          void statsQuery.refetch();
        }}
      />

      {/* Details Modal */}
      <TransactionDetails transactionId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}

export default function AllTransactionsPage() {
  const queryClient = useQueryClient();

  return (
    <AdminLayoutShell
      onRefresh={() => {
        void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
      }}
    >
      {({ isAuthorized }) => <AllTransactionsContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

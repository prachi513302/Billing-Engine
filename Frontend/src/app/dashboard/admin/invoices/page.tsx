'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { CreateInvoiceDialog } from '@/components/invoices/CreateInvoiceDialog';
import { InvoiceDashboardCharts } from '@/components/invoices/InvoiceDashboardCharts';
import { InvoiceEmailDialog } from '@/components/invoices/InvoiceEmailDialog';
import {
  DEFAULT_INVOICE_FILTERS,
  InvoiceFilters,
  type InvoiceFiltersState,
} from '@/components/invoices/InvoiceFilters';
import { InvoiceNavTabs } from '@/components/invoices/InvoiceNavTabs';
import { InvoiceStatsCards } from '@/components/invoices/InvoiceStatsCards';
import { InvoiceTable } from '@/components/invoices/InvoiceTable';
import {
  INVOICE_QUERY_KEYS,
  useDeleteDraftInvoice,
  useInvoiceDashboardRecent,
  useInvoiceDashboardStats,
  useInvoiceRevenue,
  useInvoices,
  useIssueInvoice,
} from '@/hooks/useInvoices';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InvoiceSummary } from '@/types/invoice.types';

function InvoicesOverviewContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<InvoiceFiltersState>(DEFAULT_INVOICE_FILTERS);
  const [createOpen, setCreateOpen] = useState(false);
  const [emailModal, setEmailModal] = useState<{ mode: 'send' | 'reminder'; inv: InvoiceSummary } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const statsQuery = useInvoiceDashboardStats(isAuthorized);
  const revQuery = useInvoiceRevenue(12, isAuthorized);
  const recentQuery = useInvoiceDashboardRecent(isAuthorized);
  const listQuery = useInvoices(
    {
      page,
      limit: 10,
      search: filters.search.trim() || undefined,
      status: filters.status,
      paymentStatus: filters.paymentStatus,
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
      minAmount: filters.minAmount || undefined,
      maxAmount: filters.maxAmount || undefined,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    },
    isAuthorized,
  );

  const issueMutation = useIssueInvoice();
  const deleteMutation = useDeleteDraftInvoice();

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Invoice Management</h2>
          <p className="mt-1 text-sm text-slate-600">
            Platform billing invoices issued by BillSphere to subscribed businesses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1D4ED8]"
        >
          <Plus className="h-4 w-4" />
          Generate Invoice
        </button>
      </div>

      <InvoiceNavTabs />

      <InvoiceStatsCards stats={statsQuery.data} isLoading={statsQuery.isLoading} />

      <InvoiceDashboardCharts
        stats={statsQuery.data}
        revenue={revQuery.data}
        recent={recentQuery.data}
        isLoading={statsQuery.isLoading || revQuery.isLoading}
      />

      <section className="rounded-2xl border border-slate-200 bg-white shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <InvoiceFilters
          filters={filters}
          onChange={(patch) => {
            setFilters((prev) => ({ ...prev, ...patch }));
            setPage(1);
          }}
          onReset={() => {
            setFilters(DEFAULT_INVOICE_FILTERS);
            setPage(1);
          }}
        />
        <InvoiceTable
          invoices={listQuery.data?.invoices ?? []}
          pagination={listQuery.data?.pagination}
          isLoading={listQuery.isLoading}
          isFetching={listQuery.isFetching}
          isError={listQuery.isError}
          errorMessage={listQuery.error ? extractAuthError(listQuery.error).message : undefined}
          onRetry={() => void listQuery.refetch()}
          onPageChange={setPage}
          onIssueDraft={async (inv) => {
            await issueMutation.mutateAsync(inv.id);
            notify(`Invoice ${inv.invoiceNumber} issued.`);
          }}
          onDeleteDraft={async (inv) => {
            if (!window.confirm(`Delete draft invoice ${inv.invoiceNumber}?`)) return;
            await deleteMutation.mutateAsync(inv.id);
            notify(`Draft ${inv.invoiceNumber} deleted.`);
          }}
          onSendReminder={(inv) => setEmailModal({ mode: 'reminder', inv })}
          onEmail={(inv) => setEmailModal({ mode: 'send', inv })}
        />
      </section>

      <CreateInvoiceDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={notify}
      />
      <InvoiceEmailDialog
        open={Boolean(emailModal)}
        mode={emailModal?.mode ?? 'send'}
        invoice={emailModal?.inv ?? null}
        onClose={() => setEmailModal(null)}
        onSuccess={notify}
      />
    </div>
  );
}

export default function AdminInvoicesPage() {
  const qc = useQueryClient();
  return (
    <AdminLayoutShell onRefresh={() => void qc.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })}>
      {({ isAuthorized }) => <InvoicesOverviewContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

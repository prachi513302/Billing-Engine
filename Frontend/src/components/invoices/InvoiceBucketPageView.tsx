'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import {
  DEFAULT_INVOICE_FILTERS,
  InvoiceFilters,
  type InvoiceFiltersState,
} from '@/components/invoices/InvoiceFilters';
import { InvoiceEmailDialog } from '@/components/invoices/InvoiceEmailDialog';
import { InvoiceNavTabs } from '@/components/invoices/InvoiceNavTabs';
import { InvoiceTable } from '@/components/invoices/InvoiceTable';
import {
  INVOICE_QUERY_KEYS,
  useDeleteDraftInvoice,
  useInvoicesByBucket,
  useIssueInvoice,
} from '@/hooks/useInvoices';
import type { InvoiceBucket } from '@/services/invoice.service';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InvoiceSummary } from '@/types/invoice.types';

function BucketInner({
  isAuthorized,
  bucket,
  title,
  description,
}: {
  isAuthorized: boolean;
  bucket: InvoiceBucket;
  title: string;
  description: string;
}) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<InvoiceFiltersState>(DEFAULT_INVOICE_FILTERS);
  const [emailModal, setEmailModal] = useState<{ mode: 'send' | 'reminder'; inv: InvoiceSummary } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const query = useInvoicesByBucket(
    bucket,
    {
      page,
      limit: 10,
      search: filters.search.trim() || undefined,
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

  const handleIssue = async (inv: InvoiceSummary) => {
    await issueMutation.mutateAsync(inv.id);
    notify(`Invoice ${inv.invoiceNumber} issued.`);
  };

  const handleDelete = async (inv: InvoiceSummary) => {
    if (!window.confirm(`Delete draft invoice ${inv.invoiceNumber}?`)) return;
    await deleteMutation.mutateAsync(inv.id);
    notify(`Draft invoice ${inv.invoiceNumber} deleted.`);
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>

      <InvoiceNavTabs />

      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <InvoiceFilters
          filters={filters}
          hideStatus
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
          invoices={query.data?.invoices ?? []}
          pagination={query.data?.pagination}
          isLoading={query.isLoading}
          isFetching={query.isFetching}
          isError={query.isError}
          errorMessage={query.error ? extractAuthError(query.error).message : undefined}
          onRetry={() => void query.refetch()}
          onPageChange={setPage}
          onIssueDraft={bucket === 'drafts' ? handleIssue : undefined}
          onDeleteDraft={bucket === 'drafts' ? handleDelete : undefined}
          onSendReminder={bucket === 'overdue' ? (inv) => setEmailModal({ mode: 'reminder', inv }) : undefined}
          onEmail={(inv) => setEmailModal({ mode: 'send', inv })}
        />
      </section>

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

export function InvoiceBucketPageView(props: {
  bucket: InvoiceBucket;
  title: string;
  description: string;
}) {
  const qc = useQueryClient();
  return (
    <AdminLayoutShell onRefresh={() => void qc.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })}>
      {({ isAuthorized }) => <BucketInner {...props} isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

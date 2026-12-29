'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileMinus, Loader2, Search, Send } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { InvoiceNavTabs } from '@/components/invoices/InvoiceNavTabs';
import { InvoicePagination } from '@/components/invoices/InvoicePagination';
import { CreditNoteStatusBadge } from '@/components/invoices/InvoiceStatusBadge';
import {
  INVOICE_QUERY_KEYS,
  useCreditNotes,
  useIssueCreditNote,
} from '@/hooks/useInvoices';
import { formatInvoiceDate, formatInvoiceMoney } from '@/types/invoice.types';

function CreditNotesContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const query = useCreditNotes({ page, limit: 10, status, search: search.trim() || undefined }, isAuthorized);
  const issueMutation = useIssueCreditNote();

  const items = query.data?.creditNotes ?? [];

  const handleIssue = async (id: string, num: string) => {
    await issueMutation.mutateAsync(id);
    setToast(`Credit note ${num} issued and applied.`);
    window.setTimeout(() => setToast(null), 5000);
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Credit Notes</h2>
        <p className="mt-1 text-sm text-slate-600">
          Manage adjustments and credits applied against issued platform invoices. Create new credit notes from an invoice details page.
        </p>
      </div>

      <InvoiceNavTabs />

      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 flex flex-wrap items-center gap-2.5 border-b border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search credit note, invoice number, or business..."
              className="h-10 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ISSUED">Issued</option>
            <option value="APPLIED">Applied</option>
            <option value="VOID">Void</option>
          </select>
        </div>

        {query.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center space-y-1">
            <FileMinus className="h-8 w-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-[#000000]">No credit notes found</p>
            <p className="text-xs text-slate-600">Open an issued invoice to issue a credit note.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="bg-slate-50 uppercase text-[11px] font-semibold text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Credit Note #</th>
                  <th className="px-4 py-3">Original Invoice</th>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3 text-right">Credit Amount</th>
                  <th className="px-4 py-3">Issue Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((cn) => (
                  <tr key={cn.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-[#000000]">{cn.creditNoteNumber}</td>
                    <td className="px-4 py-3.5">
                      <Link href={`/dashboard/admin/invoices/${cn.invoiceId}`} className="font-mono font-semibold text-[#2563EB] hover:underline">
                        {cn.invoiceNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#000000]">{cn.businessName}</td>
                    <td className="px-4 py-3.5 text-slate-700 max-w-xs truncate">{cn.reason}</td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums">{formatInvoiceMoney(cn.totalAmount, cn.currency)}</td>
                    <td className="px-4 py-3.5">{formatInvoiceDate(cn.issuedAt ?? cn.createdAt)}</td>
                    <td className="px-4 py-3.5"><CreditNoteStatusBadge status={cn.status} /></td>
                    <td className="px-5 py-3.5 text-right">
                      {cn.status === 'DRAFT' ? (
                        <button
                          type="button"
                          disabled={issueMutation.isPending}
                          onClick={() => handleIssue(cn.id, cn.creditNoteNumber)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#2563EB] px-3 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                        >
                          {issueMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                          Issue
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <InvoicePagination pagination={query.data?.pagination} onPageChange={setPage} itemLabel="credit notes" />
      </section>
    </div>
  );
}

export default function CreditNotesPage() {
  const qc = useQueryClient();
  return (
    <AdminLayoutShell onRefresh={() => void qc.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })}>
      {({ isAuthorized }) => <CreditNotesContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { History, Search } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { InvoiceNavTabs } from '@/components/invoices/InvoiceNavTabs';
import { InvoicePagination } from '@/components/invoices/InvoicePagination';
import { InvoiceEventBadge } from '@/components/invoices/InvoiceStatusBadge';
import { INVOICE_QUERY_KEYS, useInvoiceHistory } from '@/hooks/useInvoices';
import { formatInvoiceDateTime } from '@/types/invoice.types';

function HistoryContent({ isAuthorized }: { isAuthorized: boolean }) {
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState('ALL');
  const [search, setSearch] = useState('');

  const query = useInvoiceHistory(
    { page, limit: 15, eventType, search: search.trim() || undefined },
    isAuthorized,
  );
  const items = query.data?.history ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Invoice History</h2>
        <p className="mt-1 text-sm text-slate-600">
          Complete audit log of invoice creations, updates, issuances, PDF downloads, emails, payments, cancellations, and credit notes.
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
              placeholder="Search invoice number, business, or description..."
              className="h-10 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm"
            />
          </div>
          <select
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm"
          >
            <option value="ALL">All Events</option>
            <option value="CREATED">Created</option>
            <option value="UPDATED">Updated</option>
            <option value="ISSUED">Issued</option>
            <option value="PDF_GENERATED">PDF Generated</option>
            <option value="EMAILED">Emailed</option>
            <option value="RESENT">Resent</option>
            <option value="REMINDER_SENT">Reminder Sent</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="FULLY_PAID">Fully Paid</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="CREDIT_NOTE_CREATED">Credit Note Created</option>
            <option value="CREDIT_NOTE_ISSUED">Credit Note Issued</option>
          </select>
        </div>

        {query.isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center space-y-1">
            <History className="h-8 w-8 mx-auto text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-[#000000]">No invoice events found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-slate-50 uppercase text-[11px] font-semibold text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Performed By</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3"><InvoiceEventBadge eventType={h.eventType} /></td>
                    <td className="px-4 py-3">
                      <Link href={`/dashboard/admin/invoices/${h.invoiceId}`} className="font-mono font-semibold text-[#2563EB] hover:underline block">
                        {h.invoiceNumber || h.invoiceId.slice(0, 8)}
                      </Link>
                      <span className="text-slate-500">{h.businessName}</span>
                    </td>
                    <td className="px-4 py-3 text-[#000000] max-w-md">{h.description}</td>
                    <td className="px-4 py-3 text-slate-600">{h.performedByEmail || 'System'}</td>
                    <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{formatInvoiceDateTime(h.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <InvoicePagination pagination={query.data?.pagination} onPageChange={setPage} itemLabel="events" />
      </section>
    </div>
  );
}

export default function InvoiceHistoryPage() {
  const qc = useQueryClient();
  return (
    <AdminLayoutShell onRefresh={() => void qc.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })}>
      {({ isAuthorized }) => <HistoryContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

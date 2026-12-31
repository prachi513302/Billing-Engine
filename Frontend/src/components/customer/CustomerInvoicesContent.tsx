'use client';

import React, { useState } from 'react';
import { Eye, FileText, Loader2, Printer, Search, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useCustomerInvoices } from '@/hooks/customer/useCustomerPortal';
import type { CustomerInvoiceItem, CustomerInvoicesQuery } from '@/types/customer/portal.types';
import {
  formatCustomerDate,
  formatCustomerMoney,
  formatStatusLabel,
  getStatusBadgeClasses,
} from './customer-format';

type InvoiceStatusFilter = NonNullable<CustomerInvoicesQuery['status']>;

const STATUS_TABS: Array<{ value: InvoiceStatusFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PAID', label: 'Paid' },
  { value: 'ISSUED', label: 'Issued' },
  { value: 'OVERDUE', label: 'Overdue' },
];

export function CustomerInvoicesContent() {
  const user = useAuthStore((s) => s.user);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<InvoiceStatusFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CustomerInvoiceItem | null>(null);

  const query = useCustomerInvoices({ page, limit: 10, status, search });
  const data = query.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Invoices</h2>
        <p className="mt-1 text-sm text-slate-600">
          View and print your subscription invoices and payment receipts.
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4 print:hidden">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  status === tab.value
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search invoice #, business..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
            <Button type="submit" size="sm" variant="outline">
              Search
            </Button>
          </form>
        </div>
      </Card>

      {query.isError ? (
        <div className="space-y-3 print:hidden">
          <Alert variant="error">{extractAuthError(query.error).message}</Alert>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.isLoading || !data ? (
        <div className="flex justify-center py-16 print:hidden" role="status" aria-label="Loading invoices">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : data.items.length === 0 ? (
        <Card className="px-6 py-14 text-center print:hidden">
          <FileText className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-900">No invoices found</p>
          <p className="mt-1 text-xs text-slate-500">
            {status !== 'ALL' || search
              ? 'Try clearing your search or filter to see all invoices.'
              : 'Invoices and payment receipts will appear here after your first transaction.'}
          </p>
        </Card>
      ) : (
        <Card className="overflow-x-auto print:hidden">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Invoice #</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Business</th>
                <th className="px-4 py-3 font-semibold">Issued</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-4 py-3 font-semibold text-right">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((inv) => (
                <tr key={`${inv.source}-${inv.id}`} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-900">{inv.invoiceNumber}</p>
                    <p className="text-[11px] uppercase tracking-wide text-slate-400">
                      {inv.source}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-700">{inv.description}</td>
                  <td className="px-4 py-3.5 text-slate-600">{inv.businessName}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    {formatCustomerDate(inv.issuedAt)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                    {formatCustomerMoney(inv.totalAmount, inv.currency)}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                        getStatusBadgeClasses(inv.status),
                      )}
                    >
                      {formatStatusLabel(inv.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button variant="outline" size="sm" onClick={() => setSelected(inv)}>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {data && totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm text-slate-600 print:hidden">
          <span>
            Showing {(data.page - 1) * data.limit + 1}–
            {Math.min(data.page * data.limit, data.total)} of {data.total}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((prev) => prev - 1)}
            >
              Previous
            </Button>
            <span className="px-2 text-xs font-medium">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Printable Invoice / Receipt Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:static print:bg-transparent print:p-0"
          role="dialog"
          aria-modal="true"
          aria-label={`Invoice ${selected.invoiceNumber}`}
        >
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden print:shadow-none print:border-0 print:max-w-none">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 print:hidden">
              <h3 className="text-base font-bold text-slate-900">
                {selected.source === 'RECEIPT' ? 'Payment Receipt' : 'Invoice Details'}
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close invoice preview"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                    BillSphere · {selected.source}
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{selected.invoiceNumber}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Issued {formatCustomerDate(selected.issuedAt)}
                    {selected.dueDate ? ` · Due ${formatCustomerDate(selected.dueDate)}` : ''}
                  </p>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold',
                    getStatusBadgeClasses(selected.status),
                  )}
                >
                  {formatStatusLabel(selected.status)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    From
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">{selected.businessName}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Billed To
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">{user?.fullName ?? 'Customer'}</p>
                  {user?.email && <p className="text-xs text-slate-500">{user.email}</p>}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase text-slate-500">
                  <span>Description</span>
                  <span>Amount</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="font-medium text-slate-900">{selected.description}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatCustomerMoney(selected.subtotal, selected.currency)}
                  </span>
                </div>
                {selected.taxAmount > 0 && (
                  <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-600">
                    <span>Tax</span>
                    <span className="tabular-nums">
                      {formatCustomerMoney(selected.taxAmount, selected.currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-slate-200 bg-[#EFF6FF]/60 px-4 py-3 text-sm font-bold text-[#1E3A8A]">
                  <span>Total</span>
                  <span className="tabular-nums">
                    {formatCustomerMoney(selected.totalAmount, selected.currency)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Paid: <strong className="text-slate-800">{formatCustomerMoney(selected.paidAmount, selected.currency)}</strong>
                  {selected.balanceDue > 0
                    ? ` · Balance Due: ${formatCustomerMoney(selected.balanceDue, selected.currency)}`
                    : ''}
                </span>
                {selected.reference && <span className="font-mono">Ref: {selected.reference}</span>}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-3.5 print:hidden">
              <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
                Close
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

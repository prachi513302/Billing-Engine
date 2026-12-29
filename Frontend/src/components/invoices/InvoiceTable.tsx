'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  Download,
  Eye,
  FileText,
  Loader2,
  Send,
  Trash2,
} from 'lucide-react';
import { invoiceService } from '@/services/invoice.service';
import type { InvoiceSummary, PaginationMeta } from '@/types/invoice.types';
import { formatInvoiceDate, formatInvoiceMoney } from '@/types/invoice.types';
import { InvoicePagination } from './InvoicePagination';
import { InvoiceStatusBadge } from './InvoiceStatusBadge';

export interface InvoiceTableProps {
  invoices: InvoiceSummary[];
  pagination?: PaginationMeta;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onIssueDraft?: (inv: InvoiceSummary) => void;
  onDeleteDraft?: (inv: InvoiceSummary) => void;
  onSendReminder?: (inv: InvoiceSummary) => void;
  onEmail?: (inv: InvoiceSummary) => void;
}

export function InvoiceTable({
  invoices,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  emptyTitle = 'No invoices found',
  emptyDescription = 'Generate a platform invoice or adjust your filters.',
  onRetry,
  onPageChange,
  onIssueDraft,
  onDeleteDraft,
  onSendReminder,
  onEmail,
}: InvoiceTableProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownload = async (id: string) => {
    setDownloadingId(id);
    try {
      await invoiceService.downloadPdf(id);
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="p-5 sm:p-6 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-12 w-full rounded-xl bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="m-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage || 'Failed to load invoices.'}</span>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (invoices.length === 0) {
    return (
      <div className="px-6 py-14 text-center space-y-2">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <FileText className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-[#000000]">{emptyTitle}</p>
        <p className="text-xs text-slate-600">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className={isFetching ? 'opacity-75 transition-opacity' : 'transition-opacity'}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1260px] text-left text-sm">
          <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-b border-slate-100">
            <tr>
              <th className="px-5 py-3">Invoice Number</th>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Invoice Date</th>
              <th className="px-4 py-3">Due Date</th>
              <th className="px-4 py-3 text-right">Subtotal</th>
              <th className="px-4 py-3 text-right">Tax</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Paid</th>
              <th className="px-4 py-3 text-right">Balance Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-5 py-3.5">
                  <Link
                    href={`/dashboard/admin/invoices/${inv.id}`}
                    className="font-mono text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                  >
                    {inv.invoiceNumber}
                  </Link>
                  {inv.subscriptionNumber && (
                    <p className="text-[11px] text-slate-500 font-mono">{inv.subscriptionNumber}</p>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-xs font-semibold text-[#000000]">{inv.businessName}</p>
                  <p className="text-[11px] text-slate-600">{inv.businessEmail}</p>
                </td>
                <td className="px-4 py-3.5 text-xs text-[#000000] whitespace-nowrap">
                  {formatInvoiceDate(inv.invoiceDate)}
                </td>
                <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                  <p className="text-[#000000]">{formatInvoiceDate(inv.dueDate)}</p>
                  {inv.daysOverdue > 0 && (
                    <p className="text-[11px] font-semibold text-red-600">
                      {inv.daysOverdue}d overdue
                    </p>
                  )}
                </td>
                <td className="px-4 py-3.5 text-xs text-right tabular-nums text-[#000000]">
                  {formatInvoiceMoney(inv.subtotal, inv.currency)}
                </td>
                <td className="px-4 py-3.5 text-xs text-right tabular-nums text-slate-700">
                  {formatInvoiceMoney(inv.taxAmount, inv.currency)}
                </td>
                <td className="px-4 py-3.5 text-xs text-right font-bold tabular-nums text-[#000000]">
                  {formatInvoiceMoney(inv.totalAmount, inv.currency)}
                </td>
                <td className="px-4 py-3.5 text-xs text-right tabular-nums text-emerald-700 font-semibold">
                  {formatInvoiceMoney(inv.paidAmount, inv.currency)}
                </td>
                <td className="px-4 py-3.5 text-xs text-right tabular-nums font-bold text-[#000000]">
                  {formatInvoiceMoney(inv.balanceDue, inv.currency)}
                </td>
                <td className="px-4 py-3.5">
                  <InvoiceStatusBadge status={inv.effectiveStatus} />
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <Link
                      href={`/dashboard/admin/invoices/${inv.id}`}
                      title="View Details"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-[#2563EB]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Link>

                    <button
                      type="button"
                      disabled={downloadingId === inv.id}
                      onClick={() => handleDownload(inv.id)}
                      title="Download PDF"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-[#2563EB] disabled:opacity-50"
                    >
                      {downloadingId === inv.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {inv.status === 'DRAFT' && onIssueDraft && (
                      <button
                        type="button"
                        onClick={() => onIssueDraft(inv)}
                        title="Issue Invoice"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB] hover:bg-blue-100"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {inv.status === 'DRAFT' && onDeleteDraft && (
                      <button
                        type="button"
                        onClick={() => onDeleteDraft(inv)}
                        title="Delete Draft"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {inv.effectiveStatus === 'OVERDUE' && onSendReminder && (
                      <button
                        type="button"
                        onClick={() => onSendReminder(inv)}
                        title="Send Reminder"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {inv.status !== 'DRAFT' && inv.status !== 'CANCELLED' && onEmail && (
                      <button
                        type="button"
                        onClick={() => onEmail(inv)}
                        title="Send Email"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <InvoicePagination pagination={pagination} onPageChange={onPageChange} />
    </div>
  );
}

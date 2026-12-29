'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { useCancelInvoice } from '@/hooks/useInvoices';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InvoiceSummary } from '@/types/invoice.types';

export function CancelInvoiceDialog({
  open,
  invoice,
  onClose,
  onSuccess,
}: {
  open: boolean;
  invoice: InvoiceSummary | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const cancelMutation = useCancelInvoice();

  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
    }
  }, [open]);

  if (!open || !invoice) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (reason.trim().length < 3) {
      setError('Cancellation reason must be at least 3 characters.');
      return;
    }
    try {
      await cancelMutation.mutateAsync({ id: invoice.id, reason: reason.trim() });
      onSuccess(`Invoice ${invoice.invoiceNumber} cancelled.`);
      onClose();
    } catch (err) {
      setError(extractAuthError(err).message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => !cancelMutation.isPending && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#000000]">Cancel Invoice</h2>
              <p className="text-xs text-slate-600">{invoice.invoiceNumber}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <p className="text-xs text-slate-600">
            Cancelled invoices retain all historical records and cannot be reopened.
          </p>
          <textarea
            rows={3}
            required
            placeholder="Reason for cancellation..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          {error && <p className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-semibold">
              Keep Invoice
            </button>
            <button
              type="submit"
              disabled={cancelMutation.isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {cancelMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Confirm Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

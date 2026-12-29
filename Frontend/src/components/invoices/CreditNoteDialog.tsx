'use client';

import React, { useEffect, useState } from 'react';
import { FileMinus, Loader2, X } from 'lucide-react';
import { useCreateCreditNote } from '@/hooks/useInvoices';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InvoiceSummary } from '@/types/invoice.types';
import { formatInvoiceMoney } from '@/types/invoice.types';

export function CreditNoteDialog({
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
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [taxRate, setTaxRate] = useState('0');
  const [issueImmediately, setIssueImmediately] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const createMutation = useCreateCreditNote();

  useEffect(() => {
    if (open && invoice) {
      setReason('');
      setDescription(`Adjustment for ${invoice.invoiceNumber}`);
      setAmount('');
      setTaxRate('0');
      setIssueImmediately(true);
      setError(null);
    }
  }, [open, invoice]);

  if (!open || !invoice) return null;

  const maxCredit = Math.max(0, invoice.totalAmount - invoice.creditedAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Enter a valid credit amount greater than 0.');
      return;
    }
    try {
      const cn = await createMutation.mutateAsync({
        invoiceId: invoice.id,
        reason: reason.trim(),
        issueImmediately,
        items: [
          {
            description: description.trim() || `Credit adjustment`,
            quantity: 1,
            unitPrice: numAmount,
            taxRate: Number(taxRate) || 0,
          },
        ],
      });
      onSuccess(`Credit note ${cn.creditNoteNumber} ${issueImmediately ? 'issued' : 'created'}.`);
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
      onClick={() => !createMutation.isPending && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileMinus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#000000]">Create Credit Note</h2>
              <p className="text-xs text-slate-600">
                Max creditable: {formatInvoiceMoney(maxCredit, invoice.currency)}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Reason *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Billing adjustment / service credit"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Line Description *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Credit Amount *</label>
              <input
                type="number"
                required
                min={0.01}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#000000]">
            <input
              type="checkbox"
              checked={issueImmediately}
              onChange={(e) => setIssueImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Issue immediately and deduct from invoice balance
          </label>
          {error && <p className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Credit Note
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

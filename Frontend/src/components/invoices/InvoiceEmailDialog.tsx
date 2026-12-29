'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Mail, X } from 'lucide-react';
import { useSendInvoiceEmail, useSendInvoiceReminder } from '@/hooks/useInvoices';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InvoiceSummary } from '@/types/invoice.types';

export function InvoiceEmailDialog({
  open,
  mode,
  invoice,
  onClose,
  onSuccess,
}: {
  open: boolean;
  mode: 'send' | 'resend' | 'reminder';
  invoice: InvoiceSummary | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const emailMutation = useSendInvoiceEmail();
  const reminderMutation = useSendInvoiceReminder();
  const isSubmitting = emailMutation.isPending || reminderMutation.isPending;

  useEffect(() => {
    if (open && invoice) {
      setRecipientEmail(invoice.businessEmail);
      setSubject(
        mode === 'reminder'
          ? `Payment Reminder: Invoice ${invoice.invoiceNumber}`
          : `${mode === 'resend' ? 'Resend: ' : ''}Invoice ${invoice.invoiceNumber} from BillSphere`,
      );
      setMessage(
        mode === 'reminder'
          ? `This is a friendly reminder regarding the outstanding balance for invoice ${invoice.invoiceNumber}.`
          : `Please find attached platform billing invoice ${invoice.invoiceNumber}.`,
      );
      setError(null);
    }
  }, [open, invoice, mode]);

  if (!open || !invoice) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (mode === 'reminder') {
        await reminderMutation.mutateAsync({
          id: invoice.id,
          payload: { recipientEmail: recipientEmail.trim(), subject: subject.trim(), message: message.trim() },
        });
        onSuccess(`Payment reminder processed for ${recipientEmail}.`);
      } else {
        const res = await emailMutation.mutateAsync({
          id: invoice.id,
          payload: { recipientEmail: recipientEmail.trim(), subject: subject.trim(), message: message.trim() },
          isResend: mode === 'resend',
        });
        onSuccess(
          res.delivered
            ? `Invoice PDF emailed to ${res.recipientEmail}.`
            : `Email logged for ${res.recipientEmail} (${res.deliveryStatus}).`,
        );
      }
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
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#000000]">
                {mode === 'reminder'
                  ? 'Send Payment Reminder'
                  : mode === 'resend'
                    ? 'Resend Invoice PDF'
                    : 'Send Invoice Email'}
              </h2>
              <p className="text-xs text-slate-600">{invoice.invoiceNumber}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Recipient Email</label>
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Message</label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          {error && <p className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="h-9 rounded-xl border border-slate-200 px-4 text-xs font-semibold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {mode === 'reminder' ? 'Send Reminder' : 'Send Email'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

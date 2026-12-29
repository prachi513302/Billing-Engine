'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  Bell,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  FileMinus,
  FileText,
  History,
  Loader2,
  Mail,
  Send,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useDeleteDraftInvoice,
  useInvoiceDetails,
  useIssueInvoice,
  useLinkInvoicePayment,
} from '@/hooks/useInvoices';
import { invoiceService } from '@/services/invoice.service';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  formatInvoiceDate,
  formatInvoiceDateTime,
  formatInvoiceMoney,
} from '@/types/invoice.types';
import { CancelInvoiceDialog } from './CancelInvoiceDialog';
import { CreditNoteDialog } from './CreditNoteDialog';
import { InvoiceEmailDialog } from './InvoiceEmailDialog';
import {
  CreditNoteStatusBadge,
  InvoiceEventBadge,
  InvoiceStatusBadge,
} from './InvoiceStatusBadge';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-b-0 text-xs">
      <span className="font-medium text-slate-600">{label}</span>
      <span className="font-semibold text-[#000000] text-right">{value}</span>
    </div>
  );
}

export function InvoiceDetailsView({
  invoiceId,
  isAuthorized,
}: {
  invoiceId: string;
  isAuthorized: boolean;
}) {
  const router = useRouter();
  const detailsQuery = useInvoiceDetails(invoiceId, isAuthorized);
  const issueMutation = useIssueInvoice();
  const deleteMutation = useDeleteDraftInvoice();
  const linkPaymentMutation = useLinkInvoicePayment();

  const [emailModal, setEmailModal] = useState<'send' | 'resend' | 'reminder' | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showLinkPayment, setShowLinkPayment] = useState(false);
  const [paymentId, setPaymentId] = useState('');
  const [allocatedAmount, setAllocatedAmount] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  if (detailsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
        <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (detailsQuery.isError || !detailsQuery.data) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 flex items-center justify-between">
        <span>{detailsQuery.error ? extractAuthError(detailsQuery.error).message : 'Invoice not found.'}</span>
        <Link href="/dashboard/admin/invoices" className="rounded-xl bg-white border border-red-200 px-3 py-1.5 text-xs font-semibold">
          Back to Invoices
        </Link>
      </div>
    );
  }

  const { invoice, business, items, payments, history, reminders, creditNotes } = detailsQuery.data;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await invoiceService.downloadPdf(invoice.id);
    } catch (err) {
      setErrorMsg(extractAuthError(err).message);
    } finally {
      setDownloading(false);
    }
  };

  const handleIssue = async () => {
    try {
      await issueMutation.mutateAsync(invoice.id);
      notify(`Invoice ${invoice.invoiceNumber} finalized and issued.`);
    } catch (err) {
      setErrorMsg(extractAuthError(err).message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete draft invoice ${invoice.invoiceNumber}?`)) return;
    try {
      await deleteMutation.mutateAsync(invoice.id);
      router.replace('/dashboard/admin/invoices/drafts');
    } catch (err) {
      setErrorMsg(extractAuthError(err).message);
    }
  };

  const handleLinkPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await linkPaymentMutation.mutateAsync({
        id: invoice.id,
        payload: {
          paymentId: paymentId.trim(),
          ...(allocatedAmount ? { allocatedAmount: Number(allocatedAmount) } : {}),
        },
      });
      setPaymentId('');
      setAllocatedAmount('');
      setShowLinkPayment(false);
      notify('Verified payment linked to invoice.');
    } catch (err) {
      setErrorMsg(extractAuthError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link href="/dashboard/admin/invoices" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Invoices
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#000000] font-mono">
              {invoice.invoiceNumber}
            </h2>
            <InvoiceStatusBadge status={invoice.effectiveStatus} />
          </div>
          <p className="text-sm text-slate-600">{business.name} &middot; {business.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Download PDF
          </button>

          {invoice.status === 'DRAFT' && (
            <>
              <button
                type="button"
                disabled={issueMutation.isPending}
                onClick={handleIssue}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Send className="h-3.5 w-3.5" />
                Issue Invoice
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Draft
              </button>
            </>
          )}

          {invoice.status !== 'DRAFT' && invoice.status !== 'CANCELLED' && (
            <>
              <button
                type="button"
                onClick={() => setEmailModal(invoice.emailSentCount > 0 ? 'resend' : 'send')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#000000] hover:bg-slate-50"
              >
                <Mail className="h-3.5 w-3.5" />
                {invoice.emailSentCount > 0 ? 'Resend Email' : 'Send Email'}
              </button>

              {invoice.balanceDue > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setEmailModal('reminder')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Send Reminder
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLinkPayment((v) => !v)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Link Payment
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setCreditOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-semibold text-indigo-700"
              >
                <FileMinus className="h-3.5 w-3.5" />
                Credit Note
              </button>
            </>
          )}

          {invoice.status !== 'CANCELLED' && invoice.status !== 'PAID' && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700"
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Link Verified Payment Box */}
      {showLinkPayment && (
        <form onSubmit={handleLinkPayment} className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-emerald-900">Verified Payment UUID *</label>
            <input
              required
              type="text"
              value={paymentId}
              onChange={(e) => setPaymentId(e.target.value)}
              placeholder="SUCCESS payment ID from Payments module"
              className="h-10 w-full rounded-xl border border-emerald-300 bg-white px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-emerald-900">Allocated Amount (Optional)</label>
            <input
              type="number"
              min={0.01}
              step="0.01"
              value={allocatedAmount}
              onChange={(e) => setAllocatedAmount(e.target.value)}
              placeholder={`Up to ${invoice.balanceDue}`}
              className="h-10 w-full rounded-xl border border-emerald-300 bg-white px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={linkPaymentMutation.isPending}
            className="h-10 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {linkPaymentMutation.isPending ? 'Linking...' : 'Record Verified Payment'}
          </button>
        </form>
      )}

      {/* Info Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
          <h3 className="text-sm font-bold flex items-center gap-2 pb-2 border-b border-slate-100">
            <FileText className="h-4 w-4 text-[#2563EB]" />
            Invoice Information
          </h3>
          <Row label="Invoice Number" value={invoice.invoiceNumber} />
          <Row label="Status" value={<InvoiceStatusBadge status={invoice.effectiveStatus} />} />
          <Row label="Invoice Date" value={formatInvoiceDate(invoice.invoiceDate)} />
          <Row label="Due Date" value={formatInvoiceDate(invoice.dueDate)} />
          <Row
            label="Billing Period"
            value={
              invoice.billingPeriodStart && invoice.billingPeriodEnd
                ? `${formatInvoiceDate(invoice.billingPeriodStart)} – ${formatInvoiceDate(invoice.billingPeriodEnd)}`
                : '—'
            }
          />
          <Row label="Currency" value={invoice.currency} />
          {invoice.subscriptionId && (
            <Row
              label="Subscription"
              value={
                <Link href={`/dashboard/admin/subscriptions/${invoice.subscriptionId}`} className="text-[#2563EB] hover:underline font-mono">
                  {invoice.subscriptionNumber || 'View'}
                </Link>
              }
            />
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
          <h3 className="text-sm font-bold flex items-center gap-2 pb-2 border-b border-slate-100">
            <Building2 className="h-4 w-4 text-[#2563EB]" />
            Business Information
          </h3>
          <Row label="Business Name" value={business.name} />
          <Row label="Email" value={business.email} />
          <Row label="Address" value={`${business.address}, ${business.city}, ${business.state}`} />
          <Row label="Country" value={business.country} />
          <Row label="GSTIN" value={business.gstin || '—'} />
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
          <h3 className="text-sm font-bold pb-2 border-b border-slate-100">Financial Summary</h3>
          <Row label="Subtotal" value={formatInvoiceMoney(invoice.subtotal, invoice.currency)} />
          <Row label="Discount" value={`- ${formatInvoiceMoney(invoice.discountAmount, invoice.currency)}`} />
          <Row label="Taxable Amount" value={formatInvoiceMoney(invoice.taxableAmount, invoice.currency)} />
          {invoice.taxType === 'CGST_SGST' ? (
            <>
              <Row label="CGST" value={formatInvoiceMoney(invoice.cgstAmount, invoice.currency)} />
              <Row label="SGST" value={formatInvoiceMoney(invoice.sgstAmount, invoice.currency)} />
            </>
          ) : invoice.taxType === 'IGST' ? (
            <Row label="IGST" value={formatInvoiceMoney(invoice.igstAmount, invoice.currency)} />
          ) : null}
          <Row label="Total Tax" value={formatInvoiceMoney(invoice.taxAmount, invoice.currency)} />
          <Row label="Grand Total" value={formatInvoiceMoney(invoice.totalAmount, invoice.currency)} />
          {invoice.creditedAmount > 0 && (
            <Row label="Credits Applied" value={`- ${formatInvoiceMoney(invoice.creditedAmount, invoice.currency)}`} />
          )}
          <Row label="Paid Amount" value={<span className="text-emerald-700">{formatInvoiceMoney(invoice.paidAmount, invoice.currency)}</span>} />
          <Row label="Balance Due" value={<span className="text-[#1E3A8A]">{formatInvoiceMoney(invoice.balanceDue, invoice.currency)}</span>} />
        </section>
      </div>

      {/* Items Table */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-[#000000]">Invoice Items</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="bg-slate-50 uppercase text-[11px] font-semibold text-slate-600 border-b border-slate-100">
              <tr>
                <th className="px-5 py-3">Item</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Discount</th>
                <th className="px-4 py-3 text-right">Tax Rate</th>
                <th className="px-4 py-3 text-right">Tax Amount</th>
                <th className="px-5 py-3 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-[#000000]">{it.name}</p>
                    {it.description && <p className="text-slate-500">{it.description}</p>}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{it.quantity}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatInvoiceMoney(it.unitPrice, invoice.currency)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatInvoiceMoney(it.discountAmount, invoice.currency)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{it.taxRate}%</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatInvoiceMoney(it.taxAmount, invoice.currency)}</td>
                  <td className="px-5 py-3 text-right font-bold tabular-nums">{formatInvoiceMoney(it.totalAmount, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payments, Credit Notes & Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2 pb-2 border-b border-slate-100">
            <CreditCard className="h-4 w-4 text-[#2563EB]" />
            Verified Payments ({payments.length})
          </h3>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No payments linked to this invoice yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {payments.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-semibold text-[#000000]">{p.transactionId}</p>
                    <p className="text-slate-500">{p.paymentMethod || 'VERIFIED'} &middot; {formatInvoiceDate(p.paidAt ?? p.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-emerald-700">{formatInvoiceMoney(p.allocatedAmount, invoice.currency)}</p>
                    <p className="text-[11px] text-slate-500">{p.paymentStatus}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {creditNotes.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h4 className="text-xs font-bold uppercase text-slate-500">Credit Notes</h4>
              {creditNotes.map((cn) => (
                <div key={cn.id} className="flex items-center justify-between text-xs py-1">
                  <div>
                    <span className="font-mono font-semibold mr-2">{cn.creditNoteNumber}</span>
                    <CreditNoteStatusBadge status={cn.status} />
                  </div>
                  <span className="font-bold">{formatInvoiceMoney(cn.totalAmount, cn.currency)}</span>
                </div>
              ))}
            </div>
          )}

          {reminders.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-1.5">
              <h4 className="text-xs font-bold uppercase text-slate-500">Reminders Sent ({reminders.length})</h4>
              {reminders.map((r) => (
                <div key={r.id} className="flex items-center justify-between text-xs text-slate-600">
                  <span className="truncate">{r.recipientEmail} ({r.deliveryStatus})</span>
                  <span>{formatInvoiceDate(r.sentAt)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2 pb-2 border-b border-slate-100">
            <History className="h-4 w-4 text-[#2563EB]" />
            Invoice Timeline
          </h3>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No events recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {history.map((h) => (
                <li key={h.id} className="py-2.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <InvoiceEventBadge eventType={h.eventType} />
                    <span className="text-[11px] text-slate-500">{formatInvoiceDateTime(h.createdAt)}</span>
                  </div>
                  <p className="text-[#000000]">{h.description}</p>
                  <p className="text-[11px] text-slate-500">By: {h.performedByEmail || 'System'}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <InvoiceEmailDialog
        open={Boolean(emailModal)}
        mode={emailModal ?? 'send'}
        invoice={invoice}
        onClose={() => setEmailModal(null)}
        onSuccess={notify}
      />
      <CancelInvoiceDialog
        open={cancelOpen}
        invoice={invoice}
        onClose={() => setCancelOpen(false)}
        onSuccess={notify}
      />
      <CreditNoteDialog
        open={creditOpen}
        invoice={invoice}
        onClose={() => setCreditOpen(false)}
        onSuccess={notify}
      />
    </div>
  );
}

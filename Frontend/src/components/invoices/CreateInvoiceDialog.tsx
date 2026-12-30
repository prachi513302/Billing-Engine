'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { useAdminBusinesses } from '@/hooks/admin/use-admin-businesses';
import {
  useCreateInvoice,
  useInvoiceSettings,
  useInvoiceSubscriptionOptions,
} from '@/hooks/useInvoices';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InvoiceItemPayload, TaxType } from '@/types/invoice.types';
import { formatInvoiceMoney } from '@/types/invoice.types';

export function CreateInvoiceDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [businessId, setBusinessId] = useState('');
  const [subscriptionId, setSubscriptionId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 15 * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const [billingPeriodStart, setBillingPeriodStart] = useState('');
  const [billingPeriodEnd, setBillingPeriodEnd] = useState('');
  const [taxType, setTaxType] = useState<TaxType | 'AUTO'>('AUTO');
  const [issueImmediately, setIssueImmediately] = useState(false);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<InvoiceItemPayload[]>([
    { name: 'Platform Subscription Fee', description: '', quantity: 1, unitPrice: 999, discountAmount: 0, taxRate: 18 },
  ]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const bizQuery = useAdminBusinesses({ page: 1, limit: 100 }, open);
  const subQuery = useInvoiceSubscriptionOptions(businessId || undefined, open && Boolean(businessId));
  const createMutation = useCreateInvoice();
  const settingsQuery = useInvoiceSettings(open);
  const defaultTaxRate = settingsQuery.data?.defaultTaxRate ?? 18;
  const defaultsApplied = useRef(false);

  useEffect(() => {
    if (open) {
      setErrorMessage(null);
    }
  }, [open]);

  // Start from the tax rate and payment terms saved in invoice settings.
  useEffect(() => {
    const settings = settingsQuery.data;
    if (!settings || defaultsApplied.current) return;
    defaultsApplied.current = true;
    const due = new Date(Date.now() + settings.defaultPaymentTermsDays * 86_400_000);
    setDueDate(due.toISOString().slice(0, 10));
    setItems((prev) => prev.map((it) => ({ ...it, taxRate: settings.defaultTaxRate })));
  }, [settingsQuery.data]);

  const previewTotals = useMemo(() => {
    let sub = 0;
    let disc = 0;
    let tax = 0;
    for (const it of items) {
      const gross = Math.max(0, Number(it.quantity) || 0) * Math.max(0, Number(it.unitPrice) || 0);
      const d = Math.min(Math.max(0, Number(it.discountAmount) || 0), gross);
      const taxable = gross - d;
      const t = taxType === 'NONE' ? 0 : (taxable * Math.max(0, Number(it.taxRate) || 0)) / 100;
      sub += gross;
      disc += d;
      tax += t;
    }
    return {
      subtotal: sub,
      discount: disc,
      tax,
      total: Math.max(0, sub - disc) + tax,
    };
  }, [items, taxType]);

  if (!open) return null;

  const updateItem = (idx: number, patch: Partial<InvoiceItemPayload>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handleSelectSubscription = (subId: string) => {
    setSubscriptionId(subId);
    const chosen = (subQuery.data ?? []).find((s) => s.id === subId);
    if (chosen) {
      setItems([
        {
          name: `${chosen.planName} Plan (${chosen.billingCycle})`,
          description: `Subscription ${chosen.subscriptionNumber}`,
          quantity: 1,
          unitPrice: chosen.amount,
          discountAmount: 0,
          taxRate: defaultTaxRate,
        },
      ]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!businessId) {
      setErrorMessage('Please select a business.');
      return;
    }
    if (items.length === 0 || items.some((it) => !it.name.trim())) {
      setErrorMessage('Every invoice item must have a name.');
      return;
    }

    try {
      const res = await createMutation.mutateAsync({
        businessId,
        subscriptionId: subscriptionId || null,
        invoiceDate: invoiceDate ? new Date(`${invoiceDate}T00:00:00.000Z`).toISOString() : undefined,
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`).toISOString() : undefined,
        billingPeriodStart: billingPeriodStart
          ? new Date(`${billingPeriodStart}T00:00:00.000Z`).toISOString()
          : undefined,
        billingPeriodEnd: billingPeriodEnd
          ? new Date(`${billingPeriodEnd}T00:00:00.000Z`).toISOString()
          : undefined,
        // Omitted for AUTO, so the server picks the GST type from the business state.
        taxType: taxType === 'AUTO' ? undefined : taxType,
        notes: notes.trim() || undefined,
        issueImmediately,
        items: items.map((it) => ({
          name: it.name.trim(),
          description: it.description?.trim() || '',
          quantity: Number(it.quantity) || 1,
          unitPrice: Number(it.unitPrice) || 0,
          discountAmount: Number(it.discountAmount) || 0,
          taxRate: Number(it.taxRate) || 0,
        })),
      });
      onSuccess(
        `Invoice ${res.invoice.invoiceNumber} ${issueImmediately ? 'issued' : 'saved as draft'}.`,
      );
      onClose();
    } catch (err) {
      setErrorMessage(extractAuthError(err).message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-inv-title"
      onClick={() => {
        if (!createMutation.isPending) onClose();
      }}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="create-inv-title" className="text-lg font-bold text-[#000000]">
              Generate Platform Invoice
            </h2>
            <p className="text-xs text-slate-600">
              Totals, GST split (CGST/SGST/IGST), and sequential invoice numbering are computed authoritatively on the backend.
            </p>
          </div>
          <button
            type="button"
            disabled={createMutation.isPending}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Business *</label>
              <select
                value={businessId}
                onChange={(e) => {
                  setBusinessId(e.target.value);
                  setSubscriptionId('');
                }}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="">Select business...</option>
                {(bizQuery.data?.businesses ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.companyName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Subscription (Optional)</label>
              <select
                value={subscriptionId}
                onChange={(e) => handleSelectSubscription(e.target.value)}
                disabled={!businessId}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50"
              >
                <option value="">No linked subscription</option>
                {(subQuery.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subscriptionNumber} — {s.planName} ({formatInvoiceMoney(s.amount, s.currency)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Invoice Date</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Due Date</label>
              <input
                type="date"
                value={dueDate}
                min={invoiceDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">GST Tax Mode</label>
              <select
                value={taxType}
                onChange={(e) => setTaxType(e.target.value as TaxType | 'AUTO')}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="AUTO">Automatic (by business state)</option>
                <option value="CGST_SGST">CGST + SGST (Intra-state)</option>
                <option value="IGST">IGST (Inter-state)</option>
                <option value="NONE">No Tax (0%)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Billing Period Start</label>
              <input
                type="date"
                value={billingPeriodStart}
                onChange={(e) => setBillingPeriodStart(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#000000]">Billing Period End</label>
              <input
                type="date"
                value={billingPeriodEnd}
                onChange={(e) => setBillingPeriodEnd(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Invoice Items
              </h3>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { name: '', description: '', quantity: 1, unitPrice: 0, discountAmount: 0, taxRate: defaultTaxRate },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#2563EB]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-2">
              {items.map((it, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 items-center"
                >
                  <input
                    type="text"
                    placeholder="Item name *"
                    value={it.name}
                    onChange={(e) => updateItem(idx, { name: e.target.value })}
                    className="col-span-12 sm:col-span-4 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0.01}
                    step="0.01"
                    placeholder="Qty"
                    value={it.quantity}
                    onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                    className="col-span-3 sm:col-span-2 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Price"
                    value={it.unitPrice}
                    onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })}
                    className="col-span-4 sm:col-span-2 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Disc"
                    value={it.discountAmount ?? 0}
                    onChange={(e) => updateItem(idx, { discountAmount: Number(e.target.value) })}
                    className="col-span-3 sm:col-span-2 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                  />
                  <div className="col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      placeholder="Tax%"
                      value={it.taxRate ?? 0}
                      onChange={(e) => updateItem(idx, { taxRate: Number(e.target.value) })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                    />
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div>
              <p className="text-slate-600">Subtotal</p>
              <p className="font-bold text-[#000000]">{formatInvoiceMoney(previewTotals.subtotal)}</p>
            </div>
            <div>
              <p className="text-slate-600">Discount</p>
              <p className="font-bold text-[#000000]">- {formatInvoiceMoney(previewTotals.discount)}</p>
            </div>
            <div>
              <p className="text-slate-600">Est. Tax</p>
              <p className="font-bold text-[#000000]">{formatInvoiceMoney(previewTotals.tax)}</p>
            </div>
            <div>
              <p className="text-slate-600">Est. Grand Total</p>
              <p className="font-extrabold text-[#1E3A8A]">{formatInvoiceMoney(previewTotals.total)}</p>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#000000] cursor-pointer">
            <input
              type="checkbox"
              checked={issueImmediately}
              onChange={(e) => setIssueImmediately(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
            />
            Finalize and issue immediately (locks immutable invoice snapshot)
          </label>

          {errorMessage && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{issueImmediately ? 'Create & Issue Invoice' : 'Save as Draft'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

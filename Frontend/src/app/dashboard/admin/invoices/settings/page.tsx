'use client';

import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { InvoiceNavTabs } from '@/components/invoices/InvoiceNavTabs';
import {
  INVOICE_QUERY_KEYS,
  useInvoiceSettings,
  useUpdateInvoiceSettings,
} from '@/hooks/useInvoices';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { InvoiceSettings } from '@/types/invoice.types';

function SettingsContent({ isAuthorized }: { isAuthorized: boolean }) {
  const settingsQuery = useInvoiceSettings(isAuthorized);
  const updateMutation = useUpdateInvoiceSettings();
  const [form, setForm] = useState<Partial<InvoiceSettings>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (settingsQuery.data) {
      setForm(settingsQuery.data);
    }
  }, [settingsQuery.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await updateMutation.mutateAsync({
        platformBusinessName: form.platformBusinessName,
        companyAddress: form.companyAddress,
        companyEmail: form.companyEmail,
        companyPhone: form.companyPhone,
        companyGstin: form.companyGstin || null,
        companyState: form.companyState,
        companyLogoUrl: form.companyLogoUrl || null,
        invoicePrefix: form.invoicePrefix,
        creditNotePrefix: form.creditNotePrefix,
        nextInvoiceSequence: Number(form.nextInvoiceSequence) || 1,
        nextCreditNoteSequence: Number(form.nextCreditNoteSequence) || 1,
        defaultCurrency: form.defaultCurrency,
        defaultPaymentTermsDays: Number(form.defaultPaymentTermsDays) || 15,
        defaultTaxRate: Number(form.defaultTaxRate) || 0,
        bankDetails: form.bankDetails || null,
        paymentInstructions: form.paymentInstructions || null,
        invoiceFooter: form.invoiceFooter,
        termsAndConditions: form.termsAndConditions,
        authorizedSignatory: form.authorizedSignatory,
        templateAccentColor: form.templateAccentColor,
      });
      setToast('Invoice settings saved. Already issued invoices keep their immutable snapshots.');
      window.setTimeout(() => setToast(null), 5000);
    } catch (err) {
      setErrorMsg(extractAuthError(err).message);
    }
  };

  if (settingsQuery.isLoading) {
    return <div className="h-96 rounded-2xl bg-slate-100 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Invoice Settings</h2>
        <p className="mt-1 text-sm text-slate-600">
          Configure platform billing identity, numbering sequences, taxes, and PDF template defaults. Changes do not alter previously issued invoices.
        </p>
      </div>

      <InvoiceNavTabs />

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Platform Business Name</label>
            <input
              type="text"
              value={form.platformBusinessName ?? ''}
              onChange={(e) => setForm({ ...form, platformBusinessName: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Company Email</label>
            <input
              type="email"
              value={form.companyEmail ?? ''}
              onChange={(e) => setForm({ ...form, companyEmail: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Company Phone</label>
            <input
              type="text"
              value={form.companyPhone ?? ''}
              onChange={(e) => setForm({ ...form, companyPhone: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">GSTIN</label>
            <input
              type="text"
              value={form.companyGstin ?? ''}
              onChange={(e) => setForm({ ...form, companyGstin: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Company State (for GST split)</label>
            <input
              type="text"
              value={form.companyState ?? ''}
              onChange={(e) => setForm({ ...form, companyState: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Company Logo URL</label>
            <input
              type="text"
              value={form.companyLogoUrl ?? ''}
              onChange={(e) => setForm({ ...form, companyLogoUrl: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[#000000]">Company Address</label>
          <textarea
            rows={2}
            value={form.companyAddress ?? ''}
            onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Invoice Prefix</label>
            <input
              type="text"
              value={form.invoicePrefix ?? 'INV'}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Next Invoice Seq</label>
            <input
              type="number"
              min={1}
              value={form.nextInvoiceSequence ?? 1}
              onChange={(e) => setForm({ ...form, nextInvoiceSequence: Number(e.target.value) })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Default Currency</label>
            <input
              type="text"
              value={form.defaultCurrency ?? 'INR'}
              onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm uppercase"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Payment Terms (Days)</label>
            <input
              type="number"
              min={0}
              value={form.defaultPaymentTermsDays ?? 15}
              onChange={(e) => setForm({ ...form, defaultPaymentTermsDays: Number(e.target.value) })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Bank Details</label>
            <textarea
              rows={2}
              value={form.bankDetails ?? ''}
              onChange={(e) => setForm({ ...form, bankDetails: e.target.value })}
              placeholder="Account Name, Bank, Account No, IFSC..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Payment Instructions</label>
            <textarea
              rows={2}
              value={form.paymentInstructions ?? ''}
              onChange={(e) => setForm({ ...form, paymentInstructions: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Invoice Footer</label>
            <input
              type="text"
              value={form.invoiceFooter ?? ''}
              onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#000000]">Authorized Signatory</label>
            <input
              type="text"
              value={form.authorizedSignatory ?? ''}
              onChange={(e) => setForm({ ...form, authorizedSignatory: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold text-[#000000]">Terms & Conditions</label>
          <textarea
            rows={3}
            value={form.termsAndConditions ?? ''}
            onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}

export default function InvoiceSettingsPage() {
  const qc = useQueryClient();
  return (
    <AdminLayoutShell onRefresh={() => void qc.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.settings })}>
      {({ isAuthorized }) => <SettingsContent isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

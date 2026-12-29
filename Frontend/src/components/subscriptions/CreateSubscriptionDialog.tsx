'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import { useAdminBusinesses } from '@/hooks/admin/use-admin-businesses';
import { useAdminPlans } from '@/hooks/admin/use-admin-plans';
import { useCreateSubscription, useCustomerOptions } from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { BillingCycle } from '@/types/subscription.types';
import { formatMoney } from '@/types/subscription.types';

export interface CreateSubscriptionDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function CreateSubscriptionDialog({
  open,
  onClose,
  onSuccess,
}: CreateSubscriptionDialogProps) {
  const [businessId, setBusinessId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [planId, setPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [status, setStatus] = useState<'PENDING' | 'ACTIVE'>('PENDING');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [autoRenew, setAutoRenew] = useState(true);
  const [startTrial, setStartTrial] = useState(false);
  const [paymentId, setPaymentId] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const businessesQuery = useAdminBusinesses({ page: 1, limit: 100 }, open);
  const plansQuery = useAdminPlans({ page: 1, limit: 100, status: 'ACTIVE' }, open);
  const customersQuery = useCustomerOptions(businessId || undefined, open);
  const createMutation = useCreateSubscription();

  useEffect(() => {
    if (open) {
      setErrorMessage(null);
      setCustomerId('');
      setPaymentId('');
      setNotes('');
      setStartDate(new Date().toISOString().slice(0, 10));
      setStatus('PENDING');
      setAutoRenew(true);
      setStartTrial(false);
    }
  }, [open]);

  const plans = plansQuery.data?.plans ?? [];
  const selectedPlan = useMemo(() => plans.find((p) => p.id === planId) ?? null, [plans, planId]);

  useEffect(() => {
    if (selectedPlan) {
      if (billingCycle === 'MONTHLY' && !selectedPlan.allowMonthly && selectedPlan.allowAnnual) {
        setBillingCycle('YEARLY');
      } else if (billingCycle === 'YEARLY' && !selectedPlan.allowAnnual && selectedPlan.allowMonthly) {
        setBillingCycle('MONTHLY');
      }
      if (selectedPlan.trialDays === 0) {
        setStartTrial(false);
      }
    }
  }, [selectedPlan, billingCycle]);

  const computedPrice = useMemo(() => {
    if (!selectedPlan) return 0;
    return billingCycle === 'YEARLY' ? selectedPlan.annualPrice : selectedPlan.monthlyPrice;
  }, [selectedPlan, billingCycle]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!businessId) {
      setErrorMessage('Please select a business.');
      return;
    }
    if (!planId) {
      setErrorMessage('Please select an active plan.');
      return;
    }
    if (status === 'ACTIVE' && computedPrice > 0 && !startTrial && !paymentId.trim()) {
      setErrorMessage(
        'Provide a verified successful Payment ID to activate a paid subscription, or create it as Pending.',
      );
      return;
    }

    try {
      const created = await createMutation.mutateAsync({
        businessId,
        customerId: customerId || null,
        planId,
        billingCycle,
        startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : undefined,
        autoRenew,
        status,
        startTrial,
        paymentId: paymentId.trim() || null,
        notes: notes.trim() || undefined,
      });
      onSuccess(`Subscription ${created.subscriptionNumber} created successfully.`);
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
      aria-labelledby="create-sub-title"
      onClick={() => {
        if (!createMutation.isPending) onClose();
      }}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <Plus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="create-sub-title" className="text-lg font-bold text-[#000000]">
                Create Subscription
              </h2>
              <p className="text-xs text-slate-600">
                Assign a billing plan to a business and optional customer account.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={createMutation.isPending}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#000000]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-business" className="block text-xs font-semibold text-[#000000]">
                Business <span className="text-red-500">*</span>
              </label>
              <select
                id="sub-business"
                value={businessId}
                onChange={(e) => {
                  setBusinessId(e.target.value);
                  setCustomerId('');
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="">Select business...</option>
                {(businessesQuery.data?.businesses ?? []).map((biz) => (
                  <option key={biz.id} value={biz.id}>
                    {biz.companyName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-customer" className="block text-xs font-semibold text-[#000000]">
                Customer (Optional)
              </label>
              <select
                id="sub-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="">No specific customer</option>
                {(customersQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.email})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-plan" className="block text-xs font-semibold text-[#000000]">
                Plan <span className="text-red-500">*</span>
              </label>
              <select
                id="sub-plan"
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="">Select active plan...</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName} ({formatMoney(p.monthlyPrice, p.currency)}/mo)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-cycle" className="block text-xs font-semibold text-[#000000]">
                Billing Cycle
              </label>
              <select
                id="sub-cycle"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="MONTHLY" disabled={selectedPlan ? !selectedPlan.allowMonthly : false}>
                  Monthly
                </option>
                <option value="YEARLY" disabled={selectedPlan ? !selectedPlan.allowAnnual : false}>
                  Yearly
                </option>
              </select>
            </div>
          </div>

          {selectedPlan && (
            <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-3.5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#1E3A8A]">{selectedPlan.displayName}</p>
                <p className="text-[11px] text-slate-600">
                  {selectedPlan.trialDays > 0
                    ? `${selectedPlan.trialDays}-day trial available`
                    : 'No trial period'}
                </p>
              </div>
              <p className="text-base font-extrabold text-[#1E3A8A] tabular-nums">
                {formatMoney(computedPrice, selectedPlan.currency)}
                <span className="text-xs font-medium">/{billingCycle === 'YEARLY' ? 'yr' : 'mo'}</span>
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-start-date" className="block text-xs font-semibold text-[#000000]">
                Start Date
              </label>
              <input
                id="sub-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sub-status" className="block text-xs font-semibold text-[#000000]">
                Initial Status
              </label>
              <select
                id="sub-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PENDING' | 'ACTIVE')}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="PENDING">Pending (Awaiting Payment)</option>
                <option value="ACTIVE">Active (Requires Verified Payment or Trial)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#000000] cursor-pointer">
              <input
                type="checkbox"
                checked={autoRenew}
                onChange={(e) => setAutoRenew(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              Enable Auto-Renewal
            </label>

            {selectedPlan && selectedPlan.trialDays > 0 && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#000000] cursor-pointer">
                <input
                  type="checkbox"
                  checked={startTrial}
                  onChange={(e) => setStartTrial(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                />
                Start {selectedPlan.trialDays}-day Trial
              </label>
            )}
          </div>

          {status === 'ACTIVE' && !startTrial && computedPrice > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="sub-payment-id" className="block text-xs font-semibold text-[#000000]">
                Verified Payment ID (UUID) <span className="text-red-500">*</span>
              </label>
              <input
                id="sub-payment-id"
                type="text"
                value={paymentId}
                onChange={(e) => setPaymentId(e.target.value)}
                placeholder="Paste SUCCESS payment UUID from Payments module"
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="sub-notes" className="block text-xs font-semibold text-[#000000]">
              Notes (Optional)
            </label>
            <textarea
              id="sub-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional administrative note..."
              className="block w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 py-2 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={createMutation.isPending}
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#000000] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Create Subscription</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

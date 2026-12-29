'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Loader2, X } from 'lucide-react';
import { useAdminPlans } from '@/hooks/admin/use-admin-plans';
import { useDowngradeSubscription, useUpgradeSubscription } from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type {
  BillingCycle,
  SubscriptionChangeMode,
  SubscriptionSummary,
} from '@/types/subscription.types';
import {
  formatBillingCycleLabel,
  formatMoney,
  formatSubscriptionDate,
} from '@/types/subscription.types';

export interface PlanChangeDialogProps {
  open: boolean;
  mode: 'UPGRADE' | 'DOWNGRADE';
  subscription: SubscriptionSummary | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function PlanChangeDialog({
  open,
  mode,
  subscription,
  onClose,
  onSuccess,
}: PlanChangeDialogProps) {
  const [newPlanId, setNewPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('MONTHLY');
  const [effectiveMode, setEffectiveMode] = useState<SubscriptionChangeMode>('IMMEDIATE');
  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const plansQuery = useAdminPlans({ page: 1, limit: 100, status: 'ACTIVE' }, open);
  const upgradeMutation = useUpgradeSubscription();
  const downgradeMutation = useDowngradeSubscription();

  const isUpgrade = mode === 'UPGRADE';
  const isSubmitting = upgradeMutation.isPending || downgradeMutation.isPending;

  useEffect(() => {
    if (open && subscription) {
      setNewPlanId('');
      setBillingCycle(subscription.billingCycle);
      setEffectiveMode(isUpgrade ? 'IMMEDIATE' : 'NEXT_BILLING_CYCLE');
      setReason('');
      setErrorMessage(null);
    }
  }, [open, subscription, isUpgrade]);

  const eligiblePlans = useMemo(() => {
    if (!subscription) return [];
    const currentAmount = subscription.amount;
    const currentMonthlyEq =
      subscription.billingCycle === 'YEARLY' ? currentAmount / 12 : currentAmount;

    return (plansQuery.data?.plans ?? []).filter((plan) => {
      if (billingCycle === 'MONTHLY' && !plan.allowMonthly) return false;
      if (billingCycle === 'YEARLY' && !plan.allowAnnual) return false;
      if (plan.id === subscription.planId && billingCycle === subscription.billingCycle) {
        return false;
      }

      const candidatePrice = billingCycle === 'YEARLY' ? plan.annualPrice : plan.monthlyPrice;
      const candidateMonthlyEq = billingCycle === 'YEARLY' ? candidatePrice / 12 : candidatePrice;

      if (isUpgrade) {
        return candidatePrice > currentAmount || candidateMonthlyEq > currentMonthlyEq;
      }
      return candidatePrice < currentAmount || candidateMonthlyEq < currentMonthlyEq;
    });
  }, [plansQuery.data?.plans, subscription, billingCycle, isUpgrade]);

  const selectedPlan = useMemo(
    () => eligiblePlans.find((p) => p.id === newPlanId) ?? null,
    [eligiblePlans, newPlanId],
  );

  if (!open || !subscription) return null;

  const newPlanPrice = selectedPlan
    ? billingCycle === 'YEARLY'
      ? selectedPlan.annualPrice
      : selectedPlan.monthlyPrice
    : 0;
  const priceDifference = selectedPlan ? newPlanPrice - subscription.amount : 0;

  const effectiveDateDisplay =
    effectiveMode === 'IMMEDIATE'
      ? 'Today (Immediate)'
      : formatSubscriptionDate(subscription.nextBillingDate ?? subscription.endDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!newPlanId) {
      setErrorMessage(`Please select a ${isUpgrade ? 'higher' : 'lower'} plan.`);
      return;
    }

    const payload = {
      newPlanId,
      billingCycle,
      effectiveMode,
      reason: reason.trim() || undefined,
    };

    try {
      if (isUpgrade) {
        await upgradeMutation.mutateAsync({ id: subscription.id, payload });
        onSuccess(
          effectiveMode === 'IMMEDIATE'
            ? `Upgraded ${subscription.subscriptionNumber} to ${selectedPlan?.displayName}.`
            : `Scheduled upgrade for ${subscription.subscriptionNumber} on next billing cycle.`,
        );
      } else {
        await downgradeMutation.mutateAsync({ id: subscription.id, payload });
        onSuccess(
          effectiveMode === 'IMMEDIATE'
            ? `Downgraded ${subscription.subscriptionNumber} to ${selectedPlan?.displayName}.`
            : `Scheduled downgrade for ${subscription.subscriptionNumber} on next billing cycle.`,
        );
      }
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
      aria-labelledby="plan-change-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={
                isUpgrade
                  ? 'flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200'
                  : 'flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200'
              }
            >
              {isUpgrade ? (
                <ArrowUpCircle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ArrowDownCircle className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h2 id="plan-change-title" className="text-lg font-bold text-[#000000]">
                {isUpgrade ? 'Upgrade Subscription Plan' : 'Downgrade Subscription Plan'}
              </h2>
              <p className="text-xs text-slate-600">
                {subscription.subscriptionNumber} &middot; {subscription.businessName}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#000000]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Current Plan Summary */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between text-xs">
          <div>
            <p className="font-semibold text-slate-500 uppercase tracking-wide text-[10px]">
              Current Plan
            </p>
            <p className="text-sm font-bold text-[#000000] mt-0.5">
              {subscription.planDisplayName}{' '}
              <span className="text-xs font-medium text-slate-600">
                ({formatBillingCycleLabel(subscription.billingCycle)})
              </span>
            </p>
          </div>
          <p className="text-sm font-extrabold text-[#000000] tabular-nums">
            {formatMoney(subscription.amount, subscription.currency)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="pc-cycle" className="block text-xs font-semibold text-[#000000]">
                Target Billing Cycle
              </label>
              <select
                id="pc-cycle"
                value={billingCycle}
                onChange={(e) => {
                  setBillingCycle(e.target.value as BillingCycle);
                  setNewPlanId('');
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pc-mode" className="block text-xs font-semibold text-[#000000]">
                Effective Timing
              </label>
              <select
                id="pc-mode"
                value={effectiveMode}
                onChange={(e) => setEffectiveMode(e.target.value as SubscriptionChangeMode)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
              >
                <option value="IMMEDIATE">Immediate</option>
                <option value="NEXT_BILLING_CYCLE">Next Billing Cycle</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pc-plan" className="block text-xs font-semibold text-[#000000]">
              Available {isUpgrade ? 'Higher' : 'Lower'} Plans{' '}
              <span className="text-red-500">*</span>
            </label>
            <select
              id="pc-plan"
              value={newPlanId}
              onChange={(e) => setNewPlanId(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 text-sm text-[#000000] focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            >
              <option value="">
                {eligiblePlans.length === 0
                  ? `No ${isUpgrade ? 'higher' : 'lower'} plans available`
                  : 'Select target plan...'}
              </option>
              {eligiblePlans.map((p) => {
                const price = billingCycle === 'YEARLY' ? p.annualPrice : p.monthlyPrice;
                return (
                  <option key={p.id} value={p.id}>
                    {p.displayName} — {formatMoney(price, p.currency)}/
                    {billingCycle === 'YEARLY' ? 'yr' : 'mo'}
                  </option>
                );
              })}
            </select>
          </div>

          {selectedPlan && (
            <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-700">New Plan Price</span>
                <span className="font-bold text-[#000000] tabular-nums">
                  {formatMoney(newPlanPrice, selectedPlan.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-700">Price Difference</span>
                <span
                  className={
                    priceDifference >= 0
                      ? 'font-bold text-emerald-700 tabular-nums'
                      : 'font-bold text-amber-700 tabular-nums'
                  }
                >
                  {priceDifference >= 0 ? '+' : ''}
                  {formatMoney(priceDifference, selectedPlan.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#DBEAFE] pt-2">
                <span className="text-slate-700">Effective Date</span>
                <span className="font-semibold text-[#1E3A8A]">{effectiveDateDisplay}</span>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="pc-reason" className="block text-xs font-semibold text-[#000000]">
              Reason / Note (Optional)
            </label>
            <textarea
              id="pc-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={`Optional reason for ${isUpgrade ? 'upgrade' : 'downgrade'}...`}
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

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#000000] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedPlan}
              className={
                isUpgrade
                  ? 'inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-emerald-700 disabled:opacity-50'
                  : 'inline-flex h-10 items-center gap-2 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-amber-700 disabled:opacity-50'
              }
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Confirm {isUpgrade ? 'Upgrade' : 'Downgrade'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { useCancelSubscription } from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { CancellationType, SubscriptionSummary } from '@/types/subscription.types';
import { formatSubscriptionDate } from '@/types/subscription.types';

export interface CancelSubscriptionDialogProps {
  open: boolean;
  subscription: SubscriptionSummary | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function CancelSubscriptionDialog({
  open,
  subscription,
  onClose,
  onSuccess,
}: CancelSubscriptionDialogProps) {
  const [cancellationType, setCancellationType] = useState<CancellationType>('END_OF_PERIOD');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cancelMutation = useCancelSubscription();

  useEffect(() => {
    if (open && subscription) {
      setCancellationType(subscription.status === 'ACTIVE' ? 'END_OF_PERIOD' : 'IMMEDIATE');
      setReason('');
      setNotes('');
      setErrorMessage(null);
    }
  }, [open, subscription]);

  if (!open || !subscription) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (reason.trim().length < 3) {
      setErrorMessage('Please enter a cancellation reason (at least 3 characters).');
      return;
    }

    try {
      await cancelMutation.mutateAsync({
        id: subscription.id,
        payload: {
          cancellationType,
          reason: reason.trim(),
          notes: notes.trim() || undefined,
        },
      });
      onSuccess(
        cancellationType === 'IMMEDIATE'
          ? `Subscription ${subscription.subscriptionNumber} cancelled immediately.`
          : `Cancellation scheduled for ${subscription.subscriptionNumber} at end of billing period.`,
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
      aria-labelledby="cancel-sub-title"
      onClick={() => {
        if (!cancelMutation.isPending) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 border border-red-200">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="cancel-sub-title" className="text-lg font-bold text-[#000000]">
                Cancel Subscription
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {subscription.subscriptionNumber} &middot; {subscription.businessName}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={cancelMutation.isPending}
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#000000]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {subscription.status === 'ACTIVE' && (
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#000000]">Cancellation Type</span>
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="cancellationType"
                  checked={cancellationType === 'END_OF_PERIOD'}
                  onChange={() => setCancellationType('END_OF_PERIOD')}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <p className="font-semibold text-[#000000]">End of Billing Period</p>
                  <p className="text-slate-600 mt-0.5">
                    Auto-renewal stops immediately. Remains active until{' '}
                    {formatSubscriptionDate(subscription.endDate ?? subscription.nextBillingDate)}.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/40 p-3 cursor-pointer hover:bg-red-50">
                <input
                  type="radio"
                  name="cancellationType"
                  checked={cancellationType === 'IMMEDIATE'}
                  onChange={() => setCancellationType('IMMEDIATE')}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <p className="font-semibold text-red-800">Cancel Immediately</p>
                  <p className="text-red-700 mt-0.5">
                    Marks subscription as Cancelled right away. Historical records are retained.
                  </p>
                </div>
              </label>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="cancel-reason" className="block text-xs font-semibold text-[#000000]">
              Cancellation Reason <span className="text-red-500">*</span>
            </label>
            <textarea
              id="cancel-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Customer requested account closure or switching provider"
              className="block w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3 py-2 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cancel-notes" className="block text-xs font-semibold text-[#000000]">
              Internal Notes (Optional)
            </label>
            <textarea
              id="cancel-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional context for the cancellation record..."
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
              disabled={cancelMutation.isPending}
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#000000] hover:bg-slate-50"
            >
              Keep Subscription
            </button>
            <button
              type="submit"
              disabled={cancelMutation.isPending}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-red-700 disabled:opacity-60"
            >
              {cancelMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Confirm Cancellation</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

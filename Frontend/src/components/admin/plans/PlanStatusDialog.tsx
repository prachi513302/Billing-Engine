'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { Plan } from '@/types/admin/admin-plan.types';

export interface PlanStatusDialogProps {
  open: boolean;
  plan: Plan | null;
  targetStatus: 'ACTIVE' | 'INACTIVE';
  isSubmitting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
}

export function PlanStatusDialog({
  open,
  plan,
  targetStatus,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: PlanStatusDialogProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open, plan?.id, targetStatus]);

  if (!open || !plan) return null;

  const isDeactivate = targetStatus === 'INACTIVE';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-status-dialog-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={
                isDeactivate
                  ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200'
              }
            >
              {isDeactivate ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h2 id="plan-status-dialog-title" className="text-lg font-bold text-[#000000]">
                {isDeactivate ? 'Deactivate Plan' : 'Activate Plan'}
              </h2>
              <p className="text-xs text-[#000000] mt-0.5 leading-relaxed">
                {isDeactivate
                  ? 'Inactive plans will not be available for new subscriptions. Existing subscriptions will continue unchanged.'
                  : 'Active plans become available for new business subscriptions.'}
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

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm space-y-1">
          <p className="font-semibold text-[#000000]">{plan.displayName}</p>
          <p className="text-xs text-[#000000]">
            Internal Name: <span className="font-mono">{plan.name}</span> &middot; Active
            subscribers: <span className="font-semibold">{plan.subscribedBusinesses}</span>
          </p>
        </div>

        {isDeactivate && (
          <div className="space-y-1.5">
            <label
              htmlFor="plan-status-reason"
              className="block text-sm font-semibold text-[#000000]"
            >
              Reason (Optional)
            </label>
            <textarea
              id="plan-status-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g., Replaced by updated pricing tier"
              className="block w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 resize-y"
            />
          </div>
        )}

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
            className="h-10 rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onConfirm(reason.trim() || undefined)}
            className={
              isDeactivate
                ? 'inline-flex h-10 items-center gap-2 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-amber-700 disabled:opacity-60'
                : 'inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-emerald-700 disabled:opacity-60'
            }
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{isDeactivate ? 'Confirm Deactivate' : 'Confirm Activate'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

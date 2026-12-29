'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { BusinessDetails } from '@/types/admin/admin-business.types';

export interface BusinessStatusDialogProps {
  open: boolean;
  action: 'SUSPEND' | 'ACTIVATE';
  business: BusinessDetails;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
}

export function BusinessStatusDialog({
  open,
  action,
  business,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: BusinessStatusDialogProps) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setValidationError(null);
    }
  }, [open, action]);

  if (!open) return null;

  const isSuspend = action === 'SUSPEND';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSuspend && reason.trim().length < 3) {
      setValidationError('Please enter a suspension reason (at least 3 characters).');
      return;
    }
    setValidationError(null);
    onConfirm(isSuspend ? reason.trim() : undefined);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-dialog-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 shadow-xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={
                isSuspend
                  ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 border border-red-200'
                  : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200'
              }
            >
              {isSuspend ? (
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h2 id="status-dialog-title" className="text-lg font-bold text-[#000000]">
                {isSuspend ? 'Suspend Business' : 'Activate Business'}
              </h2>
              <p className="text-xs text-[#000000] mt-0.5">
                {isSuspend
                  ? 'Suspended businesses cannot access protected platform APIs.'
                  : 'Restores full platform access for this business account.'}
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
          <p className="font-semibold text-[#000000]">{business.companyName}</p>
          <p className="text-xs text-[#000000]">{business.email}</p>
        </div>

        {isSuspend && (
          <div className="space-y-1.5">
            <label
              htmlFor="suspension-reason"
              className="block text-sm font-semibold text-[#000000]"
            >
              Suspension Reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id="suspension-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (validationError) setValidationError(null);
              }}
              disabled={isSubmitting}
              placeholder="e.g., Violation of platform policies"
              className="block w-full rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#000000] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-4 focus:ring-[#2563EB]/15 resize-y"
            />
            {validationError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {validationError}
              </p>
            )}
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
            type="submit"
            disabled={isSubmitting}
            className={
              isSuspend
                ? 'inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-red-700 disabled:opacity-60'
                : 'inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-emerald-700 disabled:opacity-60'
            }
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            <span>{isSuspend ? 'Confirm Suspend' : 'Confirm Activate'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

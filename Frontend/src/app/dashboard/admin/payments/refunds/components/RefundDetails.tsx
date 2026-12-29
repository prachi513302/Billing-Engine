'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  CreditCard,
  Loader2,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  formatRefundCurrency,
  formatRefundDateTime,
  formatRefundStatusLabel,
  getRefundStatusBadgeClass,
  type RefundDetailsData,
  type RefundToast,
} from '../types/refund.types';

type PendingAction = 'approve' | 'reject' | 'process' | null;

export interface RefundDetailsProps {
  refundId: string | null;
  onClose: () => void;
  onUpdated: () => void;
  onNotify: (toast: RefundToast) => void;
}

export function RefundDetails({
  refundId,
  onClose,
  onUpdated,
  onNotify,
}: RefundDetailsProps) {
  const [data, setData] = useState<RefundDetailsData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [adminRemarks, setAdminRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!refundId) {
      setData(null);
      setError(null);
      setPendingAction(null);
      return;
    }

    let active = true;
    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ refund: RefundDetailsData }>(
          `/admin/payments/refunds/${encodeURIComponent(refundId!)}`,
          { method: 'GET' },
        );
        if (active) setData(res.data.refund);
      } catch (err) {
        if (active) setError(extractAuthError(err).message);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [refundId]);

  useEffect(() => {
    if (!refundId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        if (pendingAction) setPendingAction(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [refundId, isSubmitting, pendingAction, onClose]);

  const handleConfirmAction = async () => {
    if (!data || !pendingAction) return;
    setActionError(null);

    if (pendingAction === 'reject' && rejectionReason.trim().length < 5) {
      setActionError('Rejection reason must be at least 5 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      let res: { data: { refund: RefundDetailsData } };
      if (pendingAction === 'approve') {
        res = await apiRequest<{ refund: RefundDetailsData }>(
          `/admin/payments/refunds/${encodeURIComponent(data.id)}/approve`,
          {
            method: 'PUT',
            body: { adminRemarks: adminRemarks.trim() || undefined },
          },
        );
        onNotify({ type: 'success', message: `Refund ${data.refundNumber} approved.` });
      } else if (pendingAction === 'reject') {
        res = await apiRequest<{ refund: RefundDetailsData }>(
          `/admin/payments/refunds/${encodeURIComponent(data.id)}/reject`,
          {
            method: 'PUT',
            body: {
              rejectionReason: rejectionReason.trim(),
              adminRemarks: adminRemarks.trim() || undefined,
            },
          },
        );
        onNotify({ type: 'success', message: `Refund ${data.refundNumber} rejected.` });
      } else {
        res = await apiRequest<{ refund: RefundDetailsData }>(
          `/admin/payments/refunds/${encodeURIComponent(data.id)}/process`,
          {
            method: 'POST',
            body: { adminRemarks: adminRemarks.trim() || undefined },
          },
        );
        onNotify({ type: 'success', message: `Refund ${data.refundNumber} processed via gateway.` });
      }

      setData(res.data.refund);
      setPendingAction(null);
      setAdminRemarks('');
      setRejectionReason('');
      onUpdated();
    } catch (err) {
      const msg = extractAuthError(err).message;
      setActionError(msg);
      onNotify({ type: 'error', message: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!refundId) return null;

  const canApprove = data?.status === 'REQUESTED';
  const canReject = data?.status === 'REQUESTED' || data?.status === 'APPROVED';
  const canProcess = data?.status === 'APPROVED' || data?.status === 'FAILED';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="refund-details-title"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_24px_60px_-16px_rgba(15,23,42,0.3)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-[#FFFFFF] px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB]">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 id="refund-details-title" className="text-base font-bold text-[#0F172A]">
                Refund Details
              </h3>
              {data && (
                <p className="font-mono text-xs font-medium text-[#2563EB] truncate">
                  {data.refundNumber}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close refund details"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
              <p className="text-sm font-medium">Loading refund details...</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : data ? (
            <>
              {/* Amount Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Requested Refund Amount
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">
                    {formatRefundCurrency(data.requestedAmount, data.currency)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Original: <strong>{formatRefundCurrency(data.originalAmount, data.currency)}</strong>
                    {' • '}Remaining Refundable:{' '}
                    <strong>{formatRefundCurrency(data.remainingRefundableAmount, data.currency)}</strong>
                  </p>
                </div>
                <span
                  className={`inline-flex w-fit items-center rounded-full border px-3 py-1 text-xs font-semibold ${getRefundStatusBadgeClass(data.status)}`}
                >
                  {formatRefundStatusLabel(data.status)}
                </span>
              </div>

              {/* Alerts */}
              {data.failureReason && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Gateway Failure Reason</p>
                    <p className="mt-0.5 text-xs sm:text-sm">{data.failureReason}</p>
                  </div>
                </div>
              )}

              {data.rejectionReason && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  <p className="font-semibold text-[#0F172A]">Rejection Reason</p>
                  <p className="mt-0.5 text-xs sm:text-sm">{data.rejectionReason}</p>
                </div>
              )}

              {/* Reason & Remarks */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3 text-xs sm:text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Refund Reason
                  </p>
                  <p className="mt-1 text-[#0F172A]">{data.reason}</p>
                </div>
                {data.adminRemarks && (
                  <div className="border-t border-slate-100 pt-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Admin Remarks
                    </p>
                    <p className="mt-1 text-[#0F172A]">{data.adminRemarks}</p>
                  </div>
                )}
              </div>

              {/* Original Payment & Gateway References */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <CreditCard className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    Original Transaction
                  </p>
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Transaction ID</dt>
                      <dd className="font-mono font-semibold text-[#2563EB] truncate">{data.transactionId}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Business</dt>
                      <dd className="font-medium text-[#0F172A] truncate">{data.businessName}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Plan</dt>
                      <dd className="font-medium text-[#0F172A]">{data.planName}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Method</dt>
                      <dd className="font-medium text-[#0F172A]">{data.paymentMethod}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Payment Date</dt>
                      <dd className="font-medium text-[#0F172A]">{formatRefundDateTime(data.paymentDate)}</dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Gateway &amp; Audit Trail
                  </p>
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Gateway Payment ID</dt>
                      <dd className="font-mono text-[#0F172A] truncate">
                        {data.gatewayPaymentId ?? 'Not available'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Gateway Refund ID</dt>
                      <dd className="font-mono text-[#0F172A] truncate">
                        {data.gatewayRefundId ?? 'Not yet issued'}
                      </dd>
                    </div>
                    {data.approvedAt && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Approved</dt>
                        <dd className="text-[#0F172A] truncate">{formatRefundDateTime(data.approvedAt)}</dd>
                      </div>
                    )}
                    {data.rejectedAt && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Rejected</dt>
                        <dd className="text-[#0F172A] truncate">{formatRefundDateTime(data.rejectedAt)}</dd>
                      </div>
                    )}
                    {data.completedAt && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Completed</dt>
                        <dd className="text-emerald-700 font-semibold truncate">
                          {formatRefundDateTime(data.completedAt)}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              {/* Confirmation Panel for Sensitive Actions */}
              {pendingAction && (
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 space-y-3">
                  <p className="text-sm font-bold text-[#0F172A]">
                    {pendingAction === 'approve'
                      ? 'Confirm Refund Approval'
                      : pendingAction === 'reject'
                        ? 'Confirm Refund Rejection'
                        : 'Confirm Gateway Refund Processing'}
                  </p>
                  <p className="text-xs text-slate-600">
                    {pendingAction === 'approve' &&
                      `Approve refund of ${formatRefundCurrency(data.requestedAmount, data.currency)} for ${data.businessName}.`}
                    {pendingAction === 'reject' &&
                      'Provide a mandatory reason explaining why this refund request is rejected.'}
                    {pendingAction === 'process' &&
                      'Submit this refund directly to the configured payment gateway. Status changes to Completed only after verified gateway confirmation.'}
                  </p>

                  {pendingAction === 'reject' && (
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => {
                        setRejectionReason(e.target.value);
                        setActionError(null);
                      }}
                      placeholder="Mandatory rejection reason (at least 5 characters)..."
                      className="w-full rounded-xl border border-slate-200 bg-[#FFFFFF] p-2.5 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                    />
                  )}

                  <textarea
                    rows={2}
                    value={adminRemarks}
                    onChange={(e) => setAdminRemarks(e.target.value)}
                    placeholder="Optional admin remarks..."
                    className="w-full rounded-xl border border-slate-200 bg-[#FFFFFF] p-2.5 text-xs sm:text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                  />

                  {actionError && (
                    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700" role="alert">
                      {actionError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        setPendingAction(null);
                        setActionError(null);
                      }}
                      className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-[#FFFFFF] px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleConfirmAction()}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-[#FFFFFF] disabled:opacity-60 ${
                        pendingAction === 'reject'
                          ? 'bg-red-600 hover:bg-red-700'
                          : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                      }`}
                    >
                      {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                      <span>
                        {pendingAction === 'approve'
                          ? 'Confirm Approve'
                          : pendingAction === 'reject'
                            ? 'Confirm Reject'
                            : 'Confirm Process'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        {data && !isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-6 py-3.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>

            {!pendingAction && (
              <div className="flex flex-wrap items-center gap-2">
                {canReject && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setPendingAction('reject');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-[#FFFFFF] px-3.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reject Refund</span>
                  </button>
                )}
                {canApprove && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setPendingAction('approve');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Approve Refund</span>
                  </button>
                )}
                {canProcess && (
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setPendingAction('process');
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8]"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{data.status === 'FAILED' ? 'Retry Process' : 'Process Refund'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

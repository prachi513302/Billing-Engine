'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Calendar,
  CreditCard,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  formatDateTime,
  formatMoney,
  getPaymentStatusBadgeClass,
  type TransactionRow,
} from './TransactionTable';

export interface TransactionDetailData extends TransactionRow {
  gatewayReference: string | null;
  failureReason: string | null;
  refundReason: string | null;
  refundedAt: string | null;
  billingCycle: string | null;
  subscriptionStatus: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionDetailsProps {
  transactionId: string | null;
  onClose: () => void;
}

export function TransactionDetails({
  transactionId,
  onClose,
}: TransactionDetailsProps) {
  const [data, setData] = useState<TransactionDetailData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!transactionId) {
      setData(null);
      setError(null);
      return;
    }

    let active = true;
    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ transaction: TransactionDetailData }>(
          `/admin/payments/transactions/${encodeURIComponent(transactionId!)}`,
          { method: 'GET' },
        );
        if (active) setData(res.data.transaction);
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
  }, [transactionId]);

  useEffect(() => {
    if (!transactionId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [transactionId, onClose]);

  if (!transactionId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-details-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_24px_60px_-16px_rgba(15,23,42,0.3)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-[#FFFFFF] px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB]">
              <CreditCard className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 id="tx-details-title" className="text-base font-bold text-[#0F172A] truncate">
                Transaction Details
              </h3>
              {data && (
                <p className="font-mono text-xs font-medium text-[#2563EB] truncate">
                  {data.transactionId}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
              <p className="text-sm font-medium">Loading transaction details...</p>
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
                    Transaction Amount
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#0F172A] tabular-nums">
                    {formatMoney(data.amount, data.currency)}
                  </p>
                  {data.refundType !== 'NONE' && (
                    <p className="mt-0.5 text-xs font-medium text-slate-600">
                      Net Collected:{' '}
                      <strong className="text-[#0F172A]">
                        {formatMoney(data.netAmount, data.currency)}
                      </strong>
                    </p>
                  )}
                </div>

                <span
                  className={`inline-flex w-fit items-center rounded-full border px-3 py-1 text-xs font-semibold ${getPaymentStatusBadgeClass(data.status)}`}
                >
                  {data.status.charAt(0) + data.status.slice(1).toLowerCase()}
                </span>
              </div>

              {/* Failure reason alert */}
              {data.failureReason && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Failure Reason</p>
                    <p className="mt-0.5 text-xs sm:text-sm">{data.failureReason}</p>
                  </div>
                </div>
              )}

              {/* Refund info */}
              {(data.refundType !== 'NONE' || data.refundReason || data.refundedAt) && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                      <RotateCcw className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                      Refund Information
                    </span>
                    <span className="rounded-full border border-slate-300 bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {data.refundType === 'PARTIAL' ? 'Partial Refund' : 'Full Refund'}
                    </span>
                  </div>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm pt-1">
                    <div>
                      <dt className="text-xs text-slate-500">Refunded Amount</dt>
                      <dd className="font-semibold text-[#0F172A] tabular-nums">
                        {formatMoney(data.refundedAmount, data.currency)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Refunded At</dt>
                      <dd className="font-medium text-[#0F172A]">
                        {formatDateTime(data.refundedAt)}
                      </dd>
                    </div>
                    {data.refundReason && (
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-slate-500">Refund Reason</dt>
                        <dd className="font-medium text-[#0F172A]">{data.refundReason}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}

              {/* Info grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Building2 className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    Business &amp; Plan
                  </p>
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#0F172A]">{data.businessName}</p>
                    <p className="text-xs text-slate-600">{data.businessEmail}</p>
                    <p className="text-xs text-slate-700 pt-1">
                      Plan: <strong>{data.planName}</strong>
                      {data.billingCycle ? ` (${data.billingCycle.toLowerCase()})` : ''}
                    </p>
                    {data.subscriptionNumber && (
                      <p className="text-xs font-mono text-slate-500">
                        Sub: {data.subscriptionNumber}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    Payment Metadata
                  </p>
                  <dl className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Payment Method</dt>
                      <dd className="font-medium text-[#0F172A]">{data.paymentMethod}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Gateway Reference</dt>
                      <dd className="font-mono font-medium text-[#0F172A] truncate">
                        {data.gatewayReference ?? 'Not available'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Transaction Date</dt>
                      <dd className="font-medium text-[#0F172A]">
                        {formatDateTime(data.transactionDate)}
                      </dd>
                    </div>
                    {data.paidAt && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Paid At</dt>
                        <dd className="font-medium text-[#0F172A]">
                          {formatDateTime(data.paidAt)}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

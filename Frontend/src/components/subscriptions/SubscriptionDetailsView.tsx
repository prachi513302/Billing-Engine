'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  History,
  Layers,
  Loader2,
  RefreshCw,
  User,
} from 'lucide-react';
import {
  useSubscriptionDetails,
  useSubscriptionRenewalHistory,
  useUpdateAutoRenew,
  useUpdateSubscription,
} from '@/hooks/useSubscriptions';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import {
  formatBillingCycleLabel,
  formatMoney,
  formatSubscriptionDate,
  formatSubscriptionDateTime,
} from '@/types/subscription.types';
import { CancelSubscriptionDialog } from './CancelSubscriptionDialog';
import { PlanChangeDialog } from './PlanChangeDialog';
import {
  CancellationStatusBadge,
  ChangeStatusBadge,
  ChangeTypeBadge,
  HistoryEventBadge,
  SubscriptionStatusBadge,
} from './SubscriptionStatusBadge';

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-slate-100 last:border-b-0 text-xs">
      <span className="font-medium text-slate-600">{label}</span>
      <span className="font-semibold text-[#000000] text-right">{value}</span>
    </div>
  );
}

export function SubscriptionDetailsView({
  subscriptionId,
  isAuthorized,
}: {
  subscriptionId: string;
  isAuthorized: boolean;
}) {
  const detailsQuery = useSubscriptionDetails(subscriptionId, isAuthorized);
  const renewalHistoryQuery = useSubscriptionRenewalHistory(subscriptionId, isAuthorized);
  const autoRenewMutation = useUpdateAutoRenew();
  const updateMutation = useUpdateSubscription();

  const [changeDialog, setChangeDialog] = useState<'UPGRADE' | 'DOWNGRADE' | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [activatePaymentId, setActivatePaymentId] = useState('');
  const [showActivateBox, setShowActivateBox] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const notify = (msg: string) => {
    setActionError(null);
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  if (detailsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
          <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
          <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
        </div>
      </div>
    );
  }

  if (detailsQuery.isError || !detailsQuery.data) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
      >
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>
            {detailsQuery.error
              ? extractAuthError(detailsQuery.error).message
              : 'Subscription not found.'}
          </span>
        </div>
        <Link
          href="/dashboard/admin/subscriptions"
          className="rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700"
        >
          Back to list
        </Link>
      </div>
    );
  }

  const { subscription, business, customer, plan, history, payments, invoices, changes, cancellations } =
    detailsQuery.data;

  const handleToggleAutoRenew = async () => {
    setActionError(null);
    try {
      await autoRenewMutation.mutateAsync({
        id: subscription.id,
        autoRenew: !subscription.autoRenew,
      });
      notify(`Auto-renewal turned ${!subscription.autoRenew ? 'ON' : 'OFF'}.`);
    } catch (err) {
      setActionError(extractAuthError(err).message);
    }
  };

  const handleActivateOrRenew = async (isRenewal: boolean) => {
    setActionError(null);
    try {
      await updateMutation.mutateAsync({
        id: subscription.id,
        payload: {
          status: 'ACTIVE',
          isRenewal,
          paymentId: activatePaymentId.trim() || null,
          reason: isRenewal
            ? 'Renewed subscription after payment verification.'
            : 'Activated subscription after payment verification.',
        },
      });
      setShowActivateBox(false);
      setActivatePaymentId('');
      notify(isRenewal ? 'Subscription renewed successfully.' : 'Subscription activated successfully.');
    } catch (err) {
      setActionError(extractAuthError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/dashboard/admin/subscriptions"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Subscriptions
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
              {subscription.subscriptionNumber}
            </h2>
            <SubscriptionStatusBadge status={subscription.status} />
            {subscription.hasPendingChange && (
              <span className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                Plan Change Scheduled
              </span>
            )}
            {subscription.hasActiveCancellation && (
              <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-700">
                Cancellation Scheduled
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600">
            {business.name} &middot; {plan.displayName} (
            {formatBillingCycleLabel(subscription.billingCycle)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(subscription.status === 'ACTIVE' || subscription.status === 'PENDING') && (
            <button
              type="button"
              disabled={autoRenewMutation.isPending}
              onClick={handleToggleAutoRenew}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#000000] hover:bg-slate-50 disabled:opacity-60"
            >
              {autoRenewMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Auto-Renew: {subscription.autoRenew ? 'ON' : 'OFF'}
            </button>
          )}

          {(subscription.status === 'PENDING' || subscription.status === 'EXPIRED') && (
            <button
              type="button"
              onClick={() => setShowActivateBox((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-[#FFFFFF] hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {subscription.status === 'PENDING' ? 'Activate' : 'Renew'}
            </button>
          )}

          {subscription.status === 'ACTIVE' && (
            <>
              <button
                type="button"
                disabled={subscription.hasPendingChange}
                onClick={() => setChangeDialog('UPGRADE')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-40"
              >
                <ArrowUpCircle className="h-3.5 w-3.5" />
                Upgrade
              </button>
              <button
                type="button"
                disabled={subscription.hasPendingChange}
                onClick={() => setChangeDialog('DOWNGRADE')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-40"
              >
                <ArrowDownCircle className="h-3.5 w-3.5" />
                Downgrade
              </button>
            </>
          )}

          {subscription.status !== 'CANCELLED' && !subscription.hasActiveCancellation && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <Ban className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Payment Verification Box for Activation / Renewal */}
      {showActivateBox && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 space-y-1">
            <label htmlFor="verify-payment-id" className="block text-xs font-semibold text-emerald-900">
              Verified Payment ID (UUID) — required for paid activation/renewal
            </label>
            <input
              id="verify-payment-id"
              type="text"
              value={activatePaymentId}
              onChange={(e) => setActivatePaymentId(e.target.value)}
              placeholder="Optional if a SUCCESS payment is already linked to this subscription"
              className="h-10 w-full rounded-xl border border-emerald-300 bg-white px-3 text-sm text-[#000000]"
            />
          </div>
          <button
            type="button"
            disabled={updateMutation.isPending}
            onClick={() => handleActivateOrRenew(subscription.status === 'EXPIRED')}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {updateMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Confirm {subscription.status === 'PENDING' ? 'Activation' : 'Renewal'}
          </button>
        </div>
      )}

      {/* Information Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* General & Billing */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-2">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Calendar className="h-4 w-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#000000]">Billing & Dates</h3>
          </div>
          <InfoRow label="Subscription Amount" value={formatMoney(subscription.amount, subscription.currency)} />
          <InfoRow label="Billing Cycle" value={formatBillingCycleLabel(subscription.billingCycle)} />
          <InfoRow label="Auto-Renewal" value={subscription.autoRenew ? 'Enabled' : 'Disabled'} />
          <InfoRow label="Start Date" value={formatSubscriptionDate(subscription.startDate)} />
          <InfoRow label="End Date" value={formatSubscriptionDate(subscription.endDate)} />
          <InfoRow label="Next Billing Date" value={formatSubscriptionDate(subscription.nextBillingDate)} />
          {subscription.trialStartDate && (
            <InfoRow
              label="Trial Period"
              value={`${formatSubscriptionDate(subscription.trialStartDate)} – ${formatSubscriptionDate(subscription.trialEndDate)}`}
            />
          )}
          {subscription.cancelledAt && (
            <InfoRow label="Cancelled At" value={formatSubscriptionDateTime(subscription.cancelledAt)} />
          )}
        </section>

        {/* Business & Customer */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <Building2 className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#000000]">Business Information</h3>
            </div>
            <InfoRow
              label="Company"
              value={
                <Link
                  href={`/dashboard/admin/businesses/${business.id}`}
                  className="text-[#2563EB] hover:underline"
                >
                  {business.name}
                </Link>
              }
            />
            <InfoRow label="Email" value={business.email} />
            <InfoRow label="Phone" value={business.phone || '—'} />
            <InfoRow label="Location" value={`${business.city}, ${business.state}`} />
            <InfoRow label="GSTIN" value={business.gstin || '—'} />
          </div>

          <div className="space-y-1 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 pb-1">
              <User className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#000000]">Customer Information</h3>
            </div>
            {customer ? (
              <>
                <InfoRow label="Name" value={customer.fullName} />
                <InfoRow label="Email" value={customer.email} />
                <InfoRow label="Phone" value={customer.phoneNumber || '—'} />
              </>
            ) : (
              <p className="text-xs text-slate-500 py-1">
                No individual customer attached (Business-level subscription).
              </p>
            )}
          </div>
        </section>

        {/* Assigned Plan */}
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-2">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Layers className="h-4 w-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#000000]">Assigned Plan</h3>
          </div>
          <InfoRow
            label="Plan Name"
            value={
              <Link href={`/dashboard/admin/plans/${plan.id}`} className="text-[#2563EB] hover:underline">
                {plan.displayName}
              </Link>
            }
          />
          <InfoRow label="Monthly Price" value={formatMoney(plan.monthlyPrice, plan.currency)} />
          <InfoRow label="Annual Price" value={formatMoney(plan.annualPrice, plan.currency)} />
          <InfoRow label="Trial Days" value={plan.trialDays} />
          <InfoRow label="Max Users" value={plan.maxUsers ?? 'Unlimited'} />
          <InfoRow label="Max Clients" value={plan.maxClients ?? 'Unlimited'} />
          <InfoRow label="Max Invoices" value={plan.maxInvoices ?? 'Unlimited'} />
          <InfoRow label="Plan Status" value={plan.status} />
        </section>
      </div>

      {/* Cancellation Details (if any) */}
      {cancellations.length > 0 && (
        <section className="rounded-2xl border border-red-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-3">
          <h3 className="text-sm font-bold text-[#000000] flex items-center gap-2">
            <Ban className="h-4 w-4 text-red-600" />
            Cancellation Records
          </h3>
          <div className="divide-y divide-slate-100">
            {cancellations.map((c) => (
              <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CancellationStatusBadge status={c.status} />
                    <span className="font-semibold text-[#000000]">
                      {c.cancellationType === 'IMMEDIATE' ? 'Immediate' : 'End of Period'}
                    </span>
                  </div>
                  <p className="text-[#000000]">{c.reason}</p>
                  {c.notes && <p className="text-slate-600">Notes: {c.notes}</p>}
                </div>
                <div className="text-right text-slate-600 whitespace-nowrap">
                  <p>Requested: {formatSubscriptionDate(c.requestedDate)}</p>
                  <p>Effective: {formatSubscriptionDate(c.effectiveDate)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Timeline & Change History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <History className="h-4 w-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#000000]">Subscription Timeline</h3>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No lifecycle events recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {history.map((item) => (
                <li key={item.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <HistoryEventBadge eventType={item.eventType} />
                    <span className="text-[11px] text-slate-500">
                      {formatSubscriptionDateTime(item.eventDate)}
                    </span>
                  </div>
                  <p className="text-xs text-[#000000]">{item.description}</p>
                  <p className="text-[11px] text-slate-500">
                    By: {item.performedByEmail || 'System'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <ArrowUpCircle className="h-4 w-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#000000]">Plan Change History</h3>
          </div>
          {changes.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No upgrades or downgrades yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {changes.map((ch) => (
                <li key={ch.id} className="py-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <ChangeTypeBadge type={ch.changeType} />
                      <ChangeStatusBadge status={ch.status} />
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Effective {formatSubscriptionDate(ch.effectiveDate)}
                    </span>
                  </div>
                  <p className="font-semibold text-[#000000]">
                    {ch.fromPlanName} &rarr; {ch.toPlanName} (
                    {formatMoney(ch.previousAmount, ch.currency)} &rarr;{' '}
                    {formatMoney(ch.newAmount, ch.currency)})
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {ch.effectiveMode === 'IMMEDIATE' ? 'Immediate' : 'Next Billing Cycle'} &middot;
                    Diff: {ch.priceDifference >= 0 ? '+' : ''}
                    {formatMoney(ch.priceDifference, ch.currency)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Payment & Invoice History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <CreditCard className="h-4 w-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#000000]">Payment History</h3>
          </div>
          {payments.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No payments linked to this subscription.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] uppercase text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="py-2 pr-3">Transaction</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 font-mono">{p.transactionId}</td>
                      <td className="py-2.5 pr-3 font-semibold">{formatMoney(p.amount, p.currency)}</td>
                      <td className="py-2.5 pr-3">{p.status}</td>
                      <td className="py-2.5">{formatSubscriptionDate(p.paidAt ?? p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.05)] space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <FileText className="h-4 w-4 text-[#2563EB]" />
            <h3 className="text-sm font-bold text-[#000000]">Invoice & Renewal History</h3>
          </div>
          {invoices.length > 0 ? (
            <div className="overflow-x-auto mb-3">
              <table className="w-full text-left text-xs">
                <thead className="text-[11px] uppercase text-slate-500 border-b border-slate-100">
                  <tr>
                    <th className="py-2 pr-3">Invoice</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Issued</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-3 font-mono">{inv.invoiceNumber}</td>
                      <td className="py-2.5 pr-3 font-semibold">{formatMoney(inv.amount, inv.currency)}</td>
                      <td className="py-2.5 pr-3">{inv.status}</td>
                      <td className="py-2.5">{formatSubscriptionDate(inv.issuedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-2">
              No invoices recorded yet (invoice history will appear automatically when invoices exist).
            </p>
          )}

          <div className="pt-2 border-t border-slate-100">
            <p className="text-[11px] font-semibold uppercase text-slate-500 mb-2">
              Renewal Events ({renewalHistoryQuery.data?.length ?? 0})
            </p>
            {(renewalHistoryQuery.data ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">No renewal events yet.</p>
            ) : (
              <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                {(renewalHistoryQuery.data ?? []).map((rh) => (
                  <li key={rh.id} className="text-xs flex items-center justify-between gap-2">
                    <span className="truncate text-[#000000]">{rh.description}</span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {formatSubscriptionDate(rh.eventDate)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <PlanChangeDialog
        open={Boolean(changeDialog)}
        mode={changeDialog ?? 'UPGRADE'}
        subscription={subscription}
        onClose={() => setChangeDialog(null)}
        onSuccess={notify}
      />

      <CancelSubscriptionDialog
        open={cancelOpen}
        subscription={subscription}
        onClose={() => setCancelOpen(false)}
        onSuccess={notify}
      />
    </div>
  );
}

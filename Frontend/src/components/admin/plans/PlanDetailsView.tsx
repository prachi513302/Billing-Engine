'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Edit3,
  Gauge,
  IndianRupee,
  Loader2,
  PauseCircle,
  XCircle,
} from 'lucide-react';
import {
  usePlanDetails,
  usePlanSubscribers,
  useUpdatePlanStatus,
} from '@/hooks/admin/use-admin-plans';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { formatDate, formatINR } from '@/types/admin-dashboard.types';
import {
  PLAN_FEATURE_DEFINITIONS,
  formatBillingCycles,
  formatLimit,
  formatStorageLimit,
  getCategoryLabel,
} from '@/types/admin/admin-plan.types';
import { PlanStatusBadge } from './PlanStatusBadge';
import { PlanStatusDialog } from './PlanStatusDialog';

export function PlanDetailsView({
  planId,
  isAuthorized,
}: {
  planId: string;
  isAuthorized: boolean;
}) {
  const planQuery = usePlanDetails(planId, isAuthorized);
  const subscribersQuery = usePlanSubscribers(planId, isAuthorized);
  const statusMutation = useUpdatePlanStatus();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const plan = planQuery.data;

  const handleConfirmStatus = async (reason?: string) => {
    if (!plan) return;
    setDialogError(null);
    const targetStatus = plan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    try {
      await statusMutation.mutateAsync({ planId: plan.id, status: targetStatus, reason });
      setDialogOpen(false);
      setToast(
        targetStatus === 'ACTIVE'
          ? 'Plan activated successfully.'
          : 'Plan deactivated. Existing subscriptions continue uninterrupted.',
      );
      window.setTimeout(() => setToast(null), 5000);
    } catch (err) {
      setDialogError(extractAuthError(err).message);
    }
  };

  if (planQuery.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" aria-hidden="true" />
        <p className="text-sm font-medium text-[#000000]">Loading plan details...</p>
      </div>
    );
  }

  if (planQuery.isError || !plan) {
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/admin/plans"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Plan Management</span>
        </Link>
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
          <span>
            {planQuery.error ? extractAuthError(planQuery.error).message : 'Plan not found.'}
          </span>
        </div>
      </div>
    );
  }

  const targetStatus = plan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
  const subscribers = subscribersQuery.data ?? [];

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/dashboard/admin/plans"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Plan Management</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
              {plan.displayName}
            </h2>
            <PlanStatusBadge status={plan.status} />
          </div>
          <p className="text-sm text-[#000000]">
            {plan.description || 'No description provided for this plan.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/dashboard/admin/plans/${plan.id}/edit`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-[#FFFFFF] px-4 text-xs font-semibold text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            <span>Edit Plan</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setDialogError(null);
              setDialogOpen(true);
            }}
            className={
              plan.status === 'ACTIVE'
                ? 'inline-flex h-10 items-center gap-2 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-amber-700'
                : 'inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-emerald-700'
            }
          >
            {plan.status === 'ACTIVE' ? (
              <PauseCircle className="h-4 w-4" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{plan.status === 'ACTIVE' ? 'Deactivate Plan' : 'Activate Plan'}</span>
          </button>
        </div>
      </div>

      {/* Pricing & Metadata */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-[#FFFFFF]">
            <IndianRupee className="h-4 w-4" aria-hidden="true" />
          </span>
          <h3 className="text-base font-bold text-[#000000]">Pricing &amp; Plan Details</h3>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Internal Name', value: plan.name },
            { label: 'Business Category', value: getCategoryLabel(plan.businessCategory) },
            {
              label: 'Monthly Price',
              value: plan.allowMonthly ? formatINR(plan.monthlyPrice) : 'Disabled',
            },
            {
              label: 'Annual Price',
              value: plan.allowAnnual ? formatINR(plan.annualPrice) : 'Disabled',
            },
            {
              label: 'Available Billing Cycles',
              value: formatBillingCycles(plan.allowMonthly, plan.allowAnnual),
            },
            {
              label: 'Trial Period',
              value: plan.trialDays > 0 ? `${plan.trialDays} days` : 'No trial',
            },
            {
              label: 'Subscribed Businesses',
              value: plan.subscribedBusinesses.toLocaleString('en-IN'),
            },
            { label: 'Currency', value: plan.currency },
            { label: 'Created Date', value: formatDate(plan.createdAt) },
            { label: 'Last Updated', value: formatDate(plan.updatedAt) },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
            >
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#000000]">
                {item.label}
              </dt>
              <dd className="mt-1 text-sm font-bold text-[#000000]">{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Usage Limits */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-[#FFFFFF]">
            <Gauge className="h-4 w-4" aria-hidden="true" />
          </span>
          <h3 className="text-base font-bold text-[#000000]">Usage Limits</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Maximum Users', value: formatLimit(plan.maxUsers) },
            { label: 'Maximum Clients', value: formatLimit(plan.maxClients) },
            { label: 'Maximum Invoices', value: formatLimit(plan.maxInvoices, '/month') },
            { label: 'Maximum Storage', value: formatStorageLimit(plan.maxStorageMb) },
          ].map((lim) => (
            <div
              key={lim.label}
              className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/50 p-4 text-center"
            >
              <p className="text-xs font-semibold text-[#000000]">{lim.label}</p>
              <p className="mt-1 text-xl font-extrabold text-[#2563EB]">{lim.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] space-y-4">
        <h3 className="text-base font-bold text-[#000000] border-b border-slate-100 pb-3">
          Configured Features
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PLAN_FEATURE_DEFINITIONS.map((feat) => {
            const enabled = Boolean(plan.features[feat.key]);
            return (
              <div
                key={feat.key}
                className={
                  enabled
                    ? 'flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm font-medium text-[#000000]'
                    : 'flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm text-[#000000] opacity-60'
                }
              >
                {enabled ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                )}
                <span>{feat.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subscribed Businesses */}
      <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 sm:px-6 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-[#FFFFFF]">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[#000000]">Subscribed Businesses</h3>
            <p className="text-xs text-[#000000]">
              Businesses subscribed to this plan with their agreed subscription pricing
            </p>
          </div>
        </div>

        {subscribersQuery.isLoading ? (
          <div className="p-5 space-y-2.5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : subscribers.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#000000]">
              No businesses subscribed yet
            </p>
            <p className="mt-1 text-xs text-[#000000]">
              Active and historical subscribers for this plan will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3">Company Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Billing Cycle</th>
                  <th className="px-4 py-3">Agreed Amount</th>
                  <th className="px-4 py-3">Start Date</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscribers.map((sub) => (
                  <tr key={sub.subscriptionId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-semibold text-[#2563EB] hover:underline whitespace-nowrap">
                      <Link href={`/dashboard/admin/businesses/${sub.businessId}`}>
                        {sub.companyName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#000000] whitespace-nowrap">{sub.email}</td>
                    <td className="px-4 py-3 text-[#000000] whitespace-nowrap">
                      {sub.billingCycle}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#000000] whitespace-nowrap">
                      {formatINR(sub.agreedAmount)}
                    </td>
                    <td className="px-4 py-3 text-[#000000] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {formatDate(sub.startDate)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-xs text-[#000000] whitespace-nowrap">
                      {sub.subscriptionStatus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <PlanStatusDialog
        open={dialogOpen}
        plan={plan}
        targetStatus={targetStatus}
        isSubmitting={statusMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setDialogOpen(false);
          setDialogError(null);
        }}
        onConfirm={handleConfirmStatus}
      />
    </div>
  );
}

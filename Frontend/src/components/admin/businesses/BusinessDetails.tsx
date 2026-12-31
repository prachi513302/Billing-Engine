'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import {
  useBusinessActivity,
  useBusinessDetails,
  useBusinessHistory,
  useBusinessSubscription,
  useUpdateBusinessStatus,
} from '@/hooks/admin/use-admin-businesses';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { BusinessActivity } from './BusinessActivity';
import { BusinessProfile } from './BusinessProfile';
import { BusinessStatusBadge } from './BusinessStatusBadge';
import { BusinessStatusDialog } from './BusinessStatusDialog';
import { RegistrationHistory } from './RegistrationHistory';
import { RouteAccountPanel } from './RouteAccountPanel';
import { SubscriptionOverview } from './SubscriptionOverview';

export interface BusinessDetailsProps {
  businessId: string;
  isAuthorized: boolean;
}

export function BusinessDetails({ businessId, isAuthorized }: BusinessDetailsProps) {
  const detailsQuery = useBusinessDetails(businessId, isAuthorized);
  const subscriptionQuery = useBusinessSubscription(businessId, isAuthorized);
  const activityQuery = useBusinessActivity(businessId, isAuthorized);
  const historyQuery = useBusinessHistory(businessId, isAuthorized);
  const statusMutation = useUpdateBusinessStatus(businessId);

  const [dialogAction, setDialogAction] = useState<'SUSPEND' | 'ACTIVATE' | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const business = detailsQuery.data;

  const handleConfirmStatusChange = async (reason?: string) => {
    if (!dialogAction) return;
    setDialogError(null);
    setToast(null);

    try {
      await statusMutation.mutateAsync({
        status: dialogAction === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE',
        ...(reason ? { reason } : {}),
      });
      setDialogAction(null);
      setToast({
        type: 'success',
        message:
          dialogAction === 'SUSPEND'
            ? 'Business has been suspended and recorded in audit logs.'
            : 'Business has been activated and full access is restored.',
      });
      window.setTimeout(() => setToast(null), 5000);
    } catch (err) {
      const { message } = extractAuthError(err);
      setDialogError(message);
    }
  };

  if (detailsQuery.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" aria-hidden="true" />
        <p className="text-sm font-medium text-[#000000]">Loading business details...</p>
      </div>
    );
  }

  if (detailsQuery.isError || !business) {
    const errorMsg = detailsQuery.error
      ? extractAuthError(detailsQuery.error).message
      : 'Business record not found.';
    return (
      <div className="space-y-4">
        <Link
          href="/dashboard/admin/businesses"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Business Management</span>
        </Link>
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void detailsQuery.refetch()}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 w-fit"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const isSuspended = business.status === 'SUSPENDED';
  const isActive = business.status === 'ACTIVE';

  return (
    <div className="space-y-6">
      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          className={
            toast.type === 'success'
              ? 'flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-sm'
              : 'flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 shadow-sm'
          }
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header & Status Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/dashboard/admin/businesses"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Business Management</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
              {business.companyName}
            </h2>
            <BusinessStatusBadge status={business.status} />
          </div>
          <p className="text-sm text-[#000000] font-mono text-xs">
            ID: {business.id}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isActive && (
            <button
              type="button"
              onClick={() => {
                setDialogError(null);
                setDialogAction('ACTIVATE');
              }}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-[#FFFFFF] shadow-sm hover:bg-emerald-700 transition-colors"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Activate Business</span>
            </button>
          )}
          {!isSuspended && (
            <button
              type="button"
              onClick={() => {
                setDialogError(null);
                setDialogAction('SUSPEND');
              }}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-[#FFFFFF] shadow-sm hover:bg-red-700 transition-colors"
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              <span>Suspend Business</span>
            </button>
          )}
        </div>
      </div>

      {/* Sections */}
      <BusinessProfile business={business} />

      <RouteAccountPanel businessId={businessId} isAuthorized={isAuthorized} />

      <SubscriptionOverview
        subscription={subscriptionQuery.data}
        isLoading={subscriptionQuery.isLoading}
        isError={subscriptionQuery.isError}
        errorMessage={
          subscriptionQuery.error
            ? extractAuthError(subscriptionQuery.error).message
            : undefined
        }
      />

      <BusinessActivity
        activities={activityQuery.data ?? []}
        isLoading={activityQuery.isLoading}
        isError={activityQuery.isError}
        errorMessage={
          activityQuery.error ? extractAuthError(activityQuery.error).message : undefined
        }
      />

      <RegistrationHistory
        history={historyQuery.data}
        isLoading={historyQuery.isLoading}
        isError={historyQuery.isError}
        errorMessage={
          historyQuery.error ? extractAuthError(historyQuery.error).message : undefined
        }
      />

      {/* Confirmation Dialog */}
      <BusinessStatusDialog
        open={dialogAction !== null}
        action={dialogAction ?? 'SUSPEND'}
        business={business}
        isSubmitting={statusMutation.isPending}
        errorMessage={dialogError}
        onClose={() => {
          setDialogAction(null);
          setDialogError(null);
        }}
        onConfirm={handleConfirmStatusChange}
      />
    </div>
  );
}

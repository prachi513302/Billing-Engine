'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { PlanForm } from '@/components/admin/plans/PlanForm';
import { usePlanDetails, useUpdatePlan } from '@/hooks/admin/use-admin-plans';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { PlanPayload } from '@/types/admin/admin-plan.types';

function EditPlanContent({
  planId,
  isAuthorized,
}: {
  planId: string;
  isAuthorized: boolean;
}) {
  const router = useRouter();
  const planQuery = usePlanDetails(planId, isAuthorized);
  const updateMutation = useUpdatePlan(planId);
  const [serverError, setServerError] = useState<string | null>(null);

  if (planQuery.isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" aria-hidden="true" />
        <p className="text-sm font-medium text-[#000000]">Loading plan configuration...</p>
      </div>
    );
  }

  if (planQuery.isError || !planQuery.data) {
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

  const handleSubmit = async (payload: PlanPayload) => {
    setServerError(null);
    try {
      await updateMutation.mutateAsync(payload);
      router.replace(`/dashboard/admin/plans/${planId}`);
    } catch (err) {
      setServerError(extractAuthError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={`/dashboard/admin/plans/${planId}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Plan Details</span>
        </Link>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">
          Edit Plan: {planQuery.data.displayName}
        </h2>
        <p className="text-sm text-[#000000]">
          Update pricing, usage limits, billing cycles, or feature toggles. Existing subscriptions
          keep their agreed pricing.
        </p>
      </div>

      <PlanForm
        mode="edit"
        initialPlan={planQuery.data}
        isSubmitting={updateMutation.isPending}
        serverError={serverError}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

export default function AdminEditPlanPage() {
  const params = useParams<{ planId: string }>();
  const planId = typeof params?.planId === 'string' ? params.planId : '';

  return (
    <AdminLayoutShell>
      {({ isAuthorized }) => <EditPlanContent planId={planId} isAuthorized={isAuthorized} />}
    </AdminLayoutShell>
  );
}

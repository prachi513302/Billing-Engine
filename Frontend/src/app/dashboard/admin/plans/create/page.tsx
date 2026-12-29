'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';
import { PlanForm } from '@/components/admin/plans/PlanForm';
import { useCreatePlan } from '@/hooks/admin/use-admin-plans';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { PlanPayload } from '@/types/admin/admin-plan.types';

function CreatePlanContent() {
  const router = useRouter();
  const createMutation = useCreatePlan();
  const [serverError, setServerError] = useState<string | null>(null);

  const handleSubmit = async (payload: PlanPayload) => {
    setServerError(null);
    try {
      const created = await createMutation.mutateAsync(payload);
      router.replace(`/dashboard/admin/plans/${created.id}`);
    } catch (err) {
      setServerError(extractAuthError(err).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/admin/plans"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Plan Management</span>
        </Link>
        <h2 className="text-2xl font-bold tracking-tight text-[#000000]">Create New Plan</h2>
        <p className="text-sm text-[#000000]">
          Define pricing, billing cycles, usage limits, and feature toggles for a new BillSphere plan.
        </p>
      </div>

      <PlanForm
        mode="create"
        isSubmitting={createMutation.isPending}
        serverError={serverError}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

export default function AdminCreatePlanPage() {
  return <AdminLayoutShell>{() => <CreatePlanContent />}</AdminLayoutShell>;
}

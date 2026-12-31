'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { PlanComparison } from '@/components/plans/PlanComparison';
import { Alert } from '@/components/ui/alert';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useCustomerSubscriptions } from '@/hooks/customer/useCustomerPortal';

export default function CustomerPlanPage() {
  const { purchaseId } = useParams<{ purchaseId: string }>();
  const subscriptions = useCustomerSubscriptions();
  const found = subscriptions.data?.find((s) => s.id === purchaseId);
  // Kept after a change, when the old purchase drops out of the list.
  const [remembered, setRemembered] = useState(found);
  if (found && !remembered) setRemembered(found);
  const item = remembered ?? found;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/customer/subscriptions" className="text-sm font-semibold text-[#2563EB]">
          ← Subscriptions
        </Link>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Change plan</h2>
        {item && <p className="mt-1 text-sm text-slate-600">{item.businessName}</p>}
      </div>

      {subscriptions.isLoading ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : subscriptions.isError ? (
        <Alert variant="error">{extractAuthError(subscriptions.error).message}</Alert>
      ) : item?.businessSlug ? (
        <PlanComparison owner={{ kind: 'customer', purchaseId, slug: item.businessSlug }} />
      ) : (
        <Alert variant="info">
          This subscription has changed or ended. Open Subscriptions to see your current plan.
        </Alert>
      )}
    </div>
  );
}

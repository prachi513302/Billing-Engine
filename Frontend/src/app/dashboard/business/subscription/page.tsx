import type { Metadata } from 'next';
import { PlanComparison } from '@/components/plans/PlanComparison';

export const metadata: Metadata = {
  title: 'Subscription Plan',
  description: 'View, upgrade or downgrade your BillSphere plan.',
};

export default function BusinessSubscriptionPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Subscription Plan</h2>
        <p className="mt-1 text-sm text-slate-600">
          Buy a plan, upgrade now, or schedule a lower plan for your renewal date.
        </p>
      </div>
      <PlanComparison owner={{ kind: 'business' }} />
    </div>
  );
}

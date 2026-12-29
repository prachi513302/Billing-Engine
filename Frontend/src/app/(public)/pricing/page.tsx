import type { Metadata } from 'next';
import { CTASection } from '@/components/public/CTASection';
import { PageHero } from '@/components/public/PageHero';
import { PlanComparisonTable } from '@/components/public/PlanComparisonTable';
import { PricingSection } from '@/components/public/PricingSection';
import { fetchPublicPlansServer } from '@/lib/public-plans-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Simple, transparent pricing plans for BillSphere. Choose the plan that fits your business and scale with recurring subscriptions, invoices, and analytics.',
};

export default async function PricingPage() {
  const initialPlans = await fetchPublicPlansServer();

  return (
    <>
      <PageHero
        eyebrow="Simple Pricing"
        title="Transparent plans that grow with your"
        highlight="revenue"
        description="Explore our current plans with clear pricing, usage limits, and included billing services. Upgrade whenever your business is ready."
      />

      <PricingSection showHeading={false} initialPlans={initialPlans} />

      <PlanComparisonTable initialPlans={initialPlans} />

      <CTASection />
    </>
  );
}

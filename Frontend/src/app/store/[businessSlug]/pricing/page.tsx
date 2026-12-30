import type { Metadata } from 'next';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { PricingCatalogView } from '@/components/storefront/PricingCatalogView';
import { PageHeader } from '@/components/storefront/layout-parts';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { fetchStorefrontPricingServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pricing Plans',
};

export default async function StorefrontPricingPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const result = await fetchStorefrontPricingServer(businessSlug);

  if (!result.ok) {
    return <StorefrontUnavailable status={result.status} message={result.message} />;
  }

  return (
    <div className="bg-white">
      <PageHeader title="Pricing & Plans">
        Compare free trials, subscription plans and one-time offerings from{' '}
        {result.data.business.name}.
      </PageHeader>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <PricingCatalogView slug={result.data.business.slug} data={result.data} />
      </section>
    </div>
  );
}

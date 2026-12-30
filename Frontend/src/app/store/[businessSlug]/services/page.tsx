import type { Metadata } from 'next';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { ServicesCatalogView } from '@/components/storefront/ServicesCatalogView';
import { PageHeader } from '@/components/storefront/layout-parts';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { fetchStorefrontServicesServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Products & Services',
};

export default async function StorefrontServicesPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const result = await fetchStorefrontServicesServer(businessSlug);

  if (!result.ok) {
    return <StorefrontUnavailable status={result.status} message={result.message} />;
  }

  return (
    <div className="bg-white">
      <PageHeader title="Products & Services">
        Browse the products and services offered by {result.data.business.name}.
      </PageHeader>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <ServicesCatalogView slug={result.data.business.slug} initialData={result.data} />
      </section>
    </div>
  );
}

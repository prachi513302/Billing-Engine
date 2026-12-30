import { Suspense } from 'react';
import type { Metadata } from 'next';
import { GetStartedFlowView } from '@/components/storefront/GetStartedFlowView';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { fetchStorefrontHomeServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Get Started',
};

export default async function StorefrontGetStartedPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const result = await fetchStorefrontHomeServer(businessSlug);

  if (!result.ok) {
    return <StorefrontUnavailable status={result.status} message={result.message} />;
  }

  return (
    <Suspense fallback={null}>
      <GetStartedFlowView business={result.data.business} />
    </Suspense>
  );
}

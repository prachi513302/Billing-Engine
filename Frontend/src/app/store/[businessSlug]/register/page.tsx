import { Suspense } from 'react';
import type { Metadata } from 'next';
import { StorefrontRegisterView } from '@/components/storefront/StorefrontRegisterView';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { fetchStorefrontHomeServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Customer Registration',
};

export default async function StorefrontRegisterPage({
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
      <StorefrontRegisterView business={result.data.business} />
    </Suspense>
  );
}

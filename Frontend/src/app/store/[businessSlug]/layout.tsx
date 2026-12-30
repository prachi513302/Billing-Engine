import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { MotionProvider } from '@/components/animations/MotionProvider';
import { StorefrontFooter } from '@/components/storefront/StorefrontFooter';
import { StorefrontNavbar } from '@/components/storefront/StorefrontNavbar';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { fetchStorefrontHomeServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

type Params = Promise<{ businessSlug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { businessSlug } = await params;
  const result = await fetchStorefrontHomeServer(businessSlug);
  if (!result.ok) {
    return {
      title: result.status === 404 ? 'Website Not Found' : 'Website Unavailable',
    };
  }
  const { business } = result.data;
  return {
    title: {
      default: business.name,
      template: `%s | ${business.name}`,
    },
    description:
      business.tagline ||
      business.description?.slice(0, 160) ||
      `Explore products, services, and pricing plans from ${business.name}.`,
  };
}

export default async function StorefrontLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Params;
}) {
  const { businessSlug } = await params;
  const result = await fetchStorefrontHomeServer(businessSlug);

  if (!result.ok) {
    return <StorefrontUnavailable status={result.status} message={result.message} />;
  }

  const { business } = result.data;

  return (
    <MotionProvider>
      <div className="flex min-h-screen flex-col bg-white text-navy-900">
        <a
          href="#store-main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Skip to main content
        </a>

        <StorefrontNavbar business={business} />

        <main id="store-main-content" className="flex-1 w-full overflow-x-clip">
          {children}
        </main>

        <StorefrontFooter business={business} />
      </div>
    </MotionProvider>
  );
}

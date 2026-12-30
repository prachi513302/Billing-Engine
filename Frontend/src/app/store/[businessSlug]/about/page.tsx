import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Compass, Eye, MapPin } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { PageHeader } from '@/components/storefront/layout-parts';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { formatBusinessLocation } from '@/components/storefront/format';
import { storefrontImageUrl } from '@/lib/storefront-api';
import { fetchStorefrontHomeServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Us',
};

export default async function StorefrontAboutPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const result = await fetchStorefrontHomeServer(businessSlug);

  if (!result.ok) {
    return <StorefrontUnavailable status={result.status} message={result.message} />;
  }

  const { business } = result.data;
  const base = `/store/${business.slug}`;
  const bannerSrc = storefrontImageUrl(business.bannerUrl);
  const location = formatBusinessLocation(business);

  return (
    <div className="bg-white">
      <PageHeader title={`About ${business.name}`}>
        {business.tagline && <p>{business.tagline}</p>}
        {location && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
            <MapPin className="h-4 w-4 text-brand-600" aria-hidden="true" />
            {location}
          </p>
        )}
      </PageHeader>

      <div className="mx-auto max-w-7xl space-y-14 px-4 py-14 sm:px-6 lg:px-8">
        {bannerSrc && (
          <ScrollReveal>
            <div className="overflow-hidden rounded-3xl border border-slate-200/80 shadow-card">
              <img
                src={bannerSrc}
                alt={`${business.name} showcase`}
                className="h-64 w-full object-cover sm:h-96"
              />
            </div>
          </ScrollReveal>
        )}

        <ScrollReveal>
          <div className="rounded-3xl border border-slate-200/90 bg-white p-8 shadow-card sm:p-10">
            <h2 className="text-2xl font-bold tracking-tight text-navy-900">Our Story</h2>
            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-slate-600">
              {business.description ||
                `${business.name} has not added a detailed business story yet. Please explore our services or reach out through our contact page.`}
            </p>
          </div>
        </ScrollReveal>

        {(business.mission || business.vision) && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {business.mission && (
              <ScrollReveal>
                <div className="h-full rounded-3xl border border-slate-200/90 bg-white p-8 shadow-card">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-xl font-bold text-navy-900">Our Mission</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 sm:text-base">
                    {business.mission}
                  </p>
                </div>
              </ScrollReveal>
            )}

            {business.vision && (
              <ScrollReveal delay={0.08}>
                <div className="h-full rounded-3xl border border-slate-200/90 bg-white p-8 shadow-card">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-xl font-bold text-navy-900">Our Vision</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 sm:text-base">
                    {business.vision}
                  </p>
                </div>
              </ScrollReveal>
            )}
          </div>
        )}

        {business.whyChooseUs.length > 0 && (
          <ScrollReveal>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-navy-900">
                Why Choose {business.name}
              </h2>
              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {business.whyChooseUs.map((item, idx) => (
                  <div
                    key={`about-why-${idx}`}
                    className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card"
                  >
                    <CheckCircle2 className="h-5 w-5 text-brand-600" aria-hidden="true" />
                    <h3 className="mt-3 text-base font-bold text-navy-900">{item.title}</h3>
                    {item.description && (
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        )}

        <ScrollReveal>
          <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-brand-100 bg-brand-50/60 p-8 sm:flex-row">
            <div>
              <h2 className="text-xl font-bold text-navy-900">
                Interested in working with {business.name}?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                View our current offerings or get in touch with our team.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                href={`${base}/services`}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-800 hover:bg-slate-50"
              >
                Explore Services
              </Link>
              <Link
                href={`${base}/contact`}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <span>Contact Us</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}

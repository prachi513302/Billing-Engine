import type { Metadata } from 'next';
import { Clock, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { StorefrontContactForm } from '@/components/storefront/StorefrontContactForm';
import { PageHeader } from '@/components/storefront/layout-parts';
import { StorefrontUnavailable } from '@/components/storefront/StorefrontUnavailable';
import { formatBusinessLocation } from '@/components/storefront/format';
import { fetchStorefrontHomeServer } from '@/lib/storefront-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Us',
};

export default async function StorefrontContactPage({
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
  const location = formatBusinessLocation(business);
  const fullAddress = [business.address, location].filter(Boolean).join(', ');
  const socialEntries = [
    { key: 'website', label: 'Website', href: business.socialLinks?.website },
    { key: 'linkedin', label: 'LinkedIn', href: business.socialLinks?.linkedin },
    { key: 'twitter', label: 'X / Twitter', href: business.socialLinks?.twitter },
    { key: 'instagram', label: 'Instagram', href: business.socialLinks?.instagram },
    { key: 'facebook', label: 'Facebook', href: business.socialLinks?.facebook },
  ].filter((item): item is { key: string; label: string; href: string } => Boolean(item.href));

  return (
    <div className="bg-white">
      <PageHeader title={`Contact ${business.name}`}>
        Reach out using the details below or send us an inquiry directly.
      </PageHeader>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <ScrollReveal>
              <div className="rounded-3xl border border-slate-200/90 bg-slate-50/60 p-7 shadow-card">
                <h2 className="text-xl font-bold text-navy-900">Contact Information</h2>

                <ul className="mt-6 space-y-5 text-sm text-slate-600">
                  {business.email && (
                    <li className="flex items-start gap-3.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
                        <Mail className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Email
                        </p>
                        <a
                          href={`mailto:${business.email}`}
                          className="mt-0.5 block break-all font-medium text-navy-900 hover:text-brand-700"
                        >
                          {business.email}
                        </a>
                      </div>
                    </li>
                  )}

                  {business.phone && (
                    <li className="flex items-start gap-3.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
                        <Phone className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Phone
                        </p>
                        <a
                          href={`tel:${business.phone}`}
                          className="mt-0.5 block font-medium text-navy-900 hover:text-brand-700"
                        >
                          {business.phone}
                        </a>
                      </div>
                    </li>
                  )}

                  {fullAddress && (
                    <li className="flex items-start gap-3.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Address
                        </p>
                        <p className="mt-0.5 font-medium text-navy-900">{fullAddress}</p>
                      </div>
                    </li>
                  )}

                  {business.workingHours && (
                    <li className="flex items-start gap-3.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
                        <Clock className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Working Hours
                        </p>
                        <p className="mt-0.5 whitespace-pre-line font-medium text-navy-900">
                          {business.workingHours}
                        </p>
                      </div>
                    </li>
                  )}
                </ul>

                {socialEntries.length > 0 && (
                  <div className="mt-7 border-t border-slate-200/80 pt-6">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Follow Us
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {socialEntries.map((item) => (
                        <a
                          key={item.key}
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy-800 transition-colors hover:border-brand-200 hover:text-brand-700"
                        >
                          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{item.label}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollReveal>
          </div>

          <div className="lg:col-span-7">
            <ScrollReveal delay={0.08}>
              <StorefrontContactForm slug={business.slug} businessName={business.name} />
            </ScrollReveal>
          </div>
        </div>
      </section>
    </div>
  );
}

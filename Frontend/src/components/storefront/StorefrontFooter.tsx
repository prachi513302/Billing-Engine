import Link from 'next/link';
import { Clock, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { storefrontImageUrl } from '@/lib/storefront-api';
import type { PublicBusinessProfile } from '@/types/storefront.types';
import { formatBusinessLocation, getBusinessInitials } from './format';

export function StorefrontFooter({ business }: { business: PublicBusinessProfile }) {
  const base = `/store/${business.slug}`;
  const location = formatBusinessLocation(business);
  const fullAddress = [business.address, location].filter(Boolean).join(', ');
  const logoSrc = storefrontImageUrl(business.logoUrl);

  const socialEntries = [
    { key: 'website', label: 'Website', href: business.socialLinks?.website },
    { key: 'linkedin', label: 'LinkedIn', href: business.socialLinks?.linkedin },
    { key: 'twitter', label: 'X / Twitter', href: business.socialLinks?.twitter },
    { key: 'instagram', label: 'Instagram', href: business.socialLinks?.instagram },
    { key: 'facebook', label: 'Facebook', href: business.socialLinks?.facebook },
  ].filter((item): item is { key: string; label: string; href: string } => Boolean(item.href));

  return (
    <footer className="border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4 lg:col-span-2">
            <Link href={base} className="inline-flex items-center gap-2.5">
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={`${business.name} logo`}
                  className="h-9 w-9 rounded-xl border border-slate-200 bg-white object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-xs font-bold text-white"
                >
                  {getBusinessInitials(business.name)}
                </span>
              )}
              <span className="text-lg font-bold tracking-tight text-navy-900">
                {business.name}
              </span>
            </Link>

            {(business.tagline || business.description) && (
              <p className="max-w-md text-sm leading-relaxed text-slate-600">
                {business.tagline || business.description?.slice(0, 180)}
              </p>
            )}

            {socialEntries.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {socialEntries.map((item) => (
                  <a
                    key={item.key}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-700 transition-colors hover:border-brand-200 hover:text-brand-700"
                  >
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-navy-900">Explore</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href={base} className="transition-colors hover:text-brand-700">
                  Home
                </Link>
              </li>
              <li>
                <Link href={`${base}/services`} className="transition-colors hover:text-brand-700">
                  Products &amp; Services
                </Link>
              </li>
              <li>
                <Link href={`${base}/pricing`} className="transition-colors hover:text-brand-700">
                  Pricing Plans
                </Link>
              </li>
              <li>
                <Link href={`${base}/contact`} className="transition-colors hover:text-brand-700">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href={`${base}/about`} className="transition-colors hover:text-brand-700">
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-navy-900">Contact</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              {business.email && (
                <li className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <a
                    href={`mailto:${business.email}`}
                    className="break-all transition-colors hover:text-brand-700"
                  >
                    {business.email}
                  </a>
                </li>
              )}
              {business.phone && (
                <li className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <a
                    href={`tel:${business.phone}`}
                    className="transition-colors hover:text-brand-700"
                  >
                    {business.phone}
                  </a>
                </li>
              )}
              {fullAddress && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>{fullAddress}</span>
                </li>
              )}
              {business.workingHours && (
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>{business.workingHours}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} {business.name}. All rights reserved.
          </p>
          <p>
            Powered by{' '}
            <Link href="/" className="font-semibold text-navy-700 hover:text-brand-700">
              BillSphere
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

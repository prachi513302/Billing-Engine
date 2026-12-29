import Link from 'next/link';
import { ArrowUpRight, Lock, ShieldCheck, Zap } from 'lucide-react';
import { BillSphereLogo } from '@/features/auth/components/billsphere-logo';

const PRODUCT_LINKS = [
  { href: '/services', label: 'Services' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/#features', label: 'Features' },
  { href: '/#how-it-works', label: 'How It Works' },
] as const;

const COMPANY_LINKS = [
  { href: '/about', label: 'About Us' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
  { href: '/#testimonials', label: 'Testimonials' },
] as const;

const ACCOUNT_LINKS = [
  { href: '/login', label: 'Sign In' },
  { href: '/register', label: 'Create Account' },
  { href: '/register/business', label: 'Business Sign Up' },
] as const;

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200/80 bg-slate-50/70">
      <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5 space-y-5">
            <BillSphereLogo href="/" size="md" />
            <p className="max-w-sm text-sm leading-relaxed text-slate-600">
              Automated invoicing, recurring subscriptions, credit notes, and
              GST-ready billing built for modern businesses that want clarity on
              every rupee and dollar.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                  aria-hidden="true"
                />
                All systems operational
              </span>
              <Link
                href="/register"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 transition-colors hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 rounded"
              >
                <span>Start free workspace</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <nav aria-label="Product" className="space-y-3.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                Product
              </h2>
              <ul className="space-y-2.5">
                {PRODUCT_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-slate-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 rounded"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Company" className="space-y-3.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                Company
              </h2>
              <ul className="space-y-2.5">
                {COMPANY_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-slate-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 rounded"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Account" className="space-y-3.5 col-span-2 sm:col-span-1">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                Account
              </h2>
              <ul className="space-y-2.5">
                {ACCOUNT_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-slate-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 rounded"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-slate-200/80 pt-7 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            &copy; {year} BillSphere. All rights reserved.
          </p>

          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck
                className="h-3.5 w-3.5 text-brand-600"
                aria-hidden="true"
              />
              <span>GST-Ready Invoicing</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Lock
                className="h-3.5 w-3.5 text-brand-600"
                aria-hidden="true"
              />
              <span>Role-Based Security</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Zap
                className="h-3.5 w-3.5 text-brand-600"
                aria-hidden="true"
              />
              <span>Automated Billing Engine</span>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

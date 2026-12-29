import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, MessageSquareText } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { CTASection } from '@/components/public/CTASection';
import { FAQBrowser } from '@/components/public/FAQBrowser';
import { PageHero } from '@/components/public/PageHero';

export const metadata: Metadata = {
  title: 'FAQ',
  description:
    'Find clear answers about BillSphere invoicing, recurring subscriptions, credit notes, GST compliance, and multi-role security.',
};

export default function FAQPage() {
  return (
    <>
      <PageHero
        eyebrow="Help & FAQ"
        title="Answers to everything about"
        highlight="BillSphere"
        description="Browse common questions on automated invoicing, subscription renewals, GST compliance, and workspace security."
      />

      <section className="bg-slate-50/50 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <FAQBrowser />

          <ScrollReveal className="mx-auto mt-14 max-w-3xl">
            <div className="flex flex-col items-center justify-between gap-5 rounded-3xl border border-brand-200/80 bg-gradient-to-br from-brand-50/80 to-white p-7 text-center shadow-sm sm:flex-row sm:text-left">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
                  <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-navy-900">
                    Still have a question?
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Reach out to our team for custom plans, onboarding, or
                    technical help.
                  </p>
                </div>
              </div>
              <Link
                href="/contact"
                className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                <span>Contact Us</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      <CTASection />
    </>
  );
}

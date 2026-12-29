import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  HelpCircle,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { ContactForm } from '@/components/public/ContactForm';
import { PageHero } from '@/components/public/PageHero';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Get in touch with the BillSphere team for sales inquiries, Enterprise pricing, onboarding assistance, or billing support.',
};

const CONTACT_CHANNELS = [
  {
    icon: Mail,
    label: 'Email Us',
    value: 'support@billsphere.io',
    helper: 'Typical reply within 1 business day',
  },
  {
    icon: Phone,
    label: 'Sales & Onboarding',
    value: '+91 80 4123 8900',
    helper: 'Mon–Fri, 9:30 AM – 6:30 PM IST',
  },
  {
    icon: Clock,
    label: 'Support Hours',
    value: 'Monday – Friday',
    helper: 'Priority assistance for Growth & Enterprise',
  },
  {
    icon: MapPin,
    label: 'Headquarters',
    value: 'Bengaluru, Karnataka, India',
    helper: 'Serving SaaS & service businesses globally',
  },
] as const;

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact BillSphere"
        title="Let's talk about your"
        highlight="billing workflow"
        description="Whether you are launching your first automated plan or migrating a multi-entity finance team, we are here to help."
      />

      <section className="bg-slate-50/50 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left column: channels */}
            <ScrollReveal direction="right" className="lg:col-span-5 space-y-5">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-navy-900">
                  Reach out directly
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Choose the channel that works best for you or send us a
                  message using the form.
                </p>
              </div>

              <div className="space-y-3">
                {CONTACT_CHANNELS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-200/70">
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-navy-900">
                          {item.value}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.helper}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-brand-200/70 bg-gradient-to-br from-brand-50/70 to-white p-5">
                <div className="flex items-start gap-3">
                  <HelpCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-navy-900">
                      Looking for quick answers?
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Check our searchable FAQ for details on GST compliance,
                      invoices, and customer portals.
                    </p>
                    <Link
                      href="/faq"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                    >
                      <span>Browse FAQ</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* Right column: form */}
            <ScrollReveal direction="left" delay={0.08} className="lg:col-span-7">
              <ContactForm />
            </ScrollReveal>
          </div>
        </div>
      </section>
    </>
  );
}

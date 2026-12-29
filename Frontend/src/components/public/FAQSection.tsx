import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';

const HOME_FAQS = [
  {
    question: 'What is BillSphere and who is it built for?',
    answer:
      'BillSphere is a commercial Billing Engine as a Service designed for SaaS startups, agencies, and growing businesses that need automated invoicing, recurring subscription lifecycle tracking, credit notes, and GST-ready reporting in one platform.',
  },
  {
    question: 'Does BillSphere support GST-compliant invoicing?',
    answer:
      'Yes. Businesses register with verified GSTIN formatting, and BillSphere calculates tax components automatically on every generated invoice and downloadable PDF summary.',
  },
  {
    question: 'How do my customers access their invoices?',
    answer:
      'You can invite customers via verified invitation tokens. Once registered, they receive access to a dedicated Customer Portal to view plans, check payment statuses, and download PDF invoices.',
  },
  {
    question: 'Can I handle partial payments, overdue invoices, and credit notes?',
    answer:
      'Yes. Invoices move cleanly across Draft, Issued, Unpaid, Partially Paid, Paid, Overdue, and Cancelled buckets, with built-in support for issuing linked credit notes.',
  },
  {
    question: 'Is my billing data separated by role and workspace?',
    answer:
      'Absolutely. BillSphere uses role-based access control with dedicated environments for Super Admins, Businesses, and Customers, backed by secure authentication and session management.',
  },
] as const;

export function FAQSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="border-t border-slate-200/70 bg-slate-50/50 py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
            FAQ
          </p>
          <h2
            id="faq-heading"
            className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl"
          >
            Frequently asked questions
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Quick answers to common questions about billing workflows, taxes,
            and onboarding.
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.08} className="mt-12 space-y-3">
          {HOME_FAQS.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors open:border-brand-200 open:shadow-[0_10px_28px_-16px_rgba(37,99,235,0.18)]"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 text-left text-sm font-semibold text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600/40 rounded-2xl sm:px-6 sm:py-5 sm:text-[15px] [&::-webkit-details-marker]:hidden">
                <ChevronDown
                  className="h-4 w-4 shrink-0 -rotate-90 text-brand-600 transition-transform duration-200 group-open:rotate-0"
                  aria-hidden="true"
                />
                <span>{item.question}</span>
              </summary>
              <div className="px-5 pb-5 pl-12 text-sm leading-relaxed text-slate-600 sm:px-6 sm:pb-6 sm:pl-[52px]">
                {item.answer}
              </div>
            </details>
          ))}
        </ScrollReveal>

        <div className="mt-10 text-center">
          <Link
            href="/faq"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 rounded"
          >
            <span>View all frequently asked questions</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

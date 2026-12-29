import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  ReceiptIndianRupee,
  RefreshCw,
  Users,
} from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';
import { CTASection } from '@/components/public/CTASection';
import { HowItWorks } from '@/components/public/HowItWorks';
import { PageHero } from '@/components/public/PageHero';

export const metadata: Metadata = {
  title: 'Services',
  description:
    'Explore BillSphere services: automated invoicing, recurring subscriptions, credit notes, GST compliance, multi-role portals, and revenue analytics.',
};

const SERVICE_MODULES = [
  {
    icon: FileText,
    title: 'Automated Invoicing Engine',
    description:
      'Manage the complete invoice lifecycle from initial draft to settled receipt without manual chasing.',
    capabilities: [
      'Create, edit, issue, and email invoices cleanly',
      'Instant PDF generation with itemized tax summaries',
      'Dedicated buckets: Draft, Issued, Unpaid, Partial, Paid, Overdue, Cancelled',
      'Full invoice activity history and audit visibility',
    ],
  },
  {
    icon: RefreshCw,
    title: 'Subscription Lifecycle Management',
    description:
      'Automate recurring plans, renewals, and mid-cycle adjustments across every customer workspace.',
    capabilities: [
      'Flexible monthly and annual plan configurations',
      'Streamlined plan upgrades, downgrades, and changes',
      'Automated renewal queues and pending activation tracking',
      'Structured cancellation workflows and historical logs',
    ],
  },
  {
    icon: FileSpreadsheet,
    title: 'Credit Notes & Adjustments',
    description:
      'Handle refunds, corrections, and billing discounts transparently while keeping records balanced.',
    capabilities: [
      'Issue credit notes linked directly to existing invoices',
      'Clear adjustment reasons and audit-friendly numbering',
      'Consistent reconciliation across invoice balances',
      'Instant visibility for both admins and businesses',
    ],
  },
  {
    icon: ReceiptIndianRupee,
    title: 'GST & Tax Compliance',
    description:
      'Stay audit-ready with structured tax computation and verified business tax identifiers.',
    capabilities: [
      'GSTIN format validation during business registration',
      'Automatic subtotal, tax, and total due calculations',
      'Tax-ready PDF invoices suitable for accounting exports',
      'Clear separation of taxable amounts and total collections',
    ],
  },
  {
    icon: Users,
    title: 'Role-Based Portals & Onboarding',
    description:
      'Give every user type a clean, secure workspace designed for their exact responsibilities.',
    capabilities: [
      'Dedicated Super Admin, Business, and Customer dashboards',
      'Invitation-token verification for secure customer sign-up',
      'Protected session management with token refresh flows',
      'Self-service invoice visibility that reduces support tickets',
    ],
  },
  {
    icon: BarChart3,
    title: 'Revenue Analytics & Insights',
    description:
      'Turn billing events into actionable cash-flow clarity with visual dashboards and KPI summaries.',
    capabilities: [
      'Live monthly revenue and collection-rate metrics',
      'Subscription distribution charts by plan and status',
      'Invoice status breakdown widgets for instant triage',
      'Historical trend visibility across billing cycles',
    ],
  },
] as const;

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Platform Services"
        title="Complete billing infrastructure for"
        highlight="modern businesses"
        description="From automated PDF invoicing to subscription lifecycle tracking and GST-ready reporting, every capability works together out of the box."
      >
        <Link
          href="/pricing"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700"
        >
          <span>View Pricing Plans</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/contact"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-800 transition-colors hover:border-brand-200 hover:bg-brand-50/40 hover:text-brand-700"
        >
          Talk to Sales
        </Link>
      </PageHero>

      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <StaggerContainer
            staggerDelay={0.07}
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            {SERVICE_MODULES.map((service) => {
              const Icon = service.icon;
              return (
                <StaggerItem key={service.title}>
                  <article className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:border-brand-200 hover:shadow-[0_18px_40px_-20px_rgba(37,99,235,0.2)]">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.5)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h2 className="mt-5 text-xl font-semibold text-navy-900">
                      {service.title}
                    </h2>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {service.description}
                    </p>
                    <ul className="mt-5 flex-1 space-y-2.5 border-t border-slate-100 pt-5 text-sm text-slate-700">
                      {service.capabilities.map((cap) => (
                        <li key={cap} className="flex items-start gap-2.5">
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                            aria-hidden="true"
                          />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </div>
      </section>

      {/* Security band */}
      <section className="border-y border-slate-200/70 bg-slate-50/50 py-14">
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left lg:px-8">
          <ScrollReveal className="flex flex-1 flex-col items-center gap-4 md:flex-row md:items-start">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-navy-900">
                Security built into every API and portal
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                All billing operations run behind role-verified access checks,
                structured validation schemas, and token-authenticated sessions
                so financial records stay isolated and trustworthy.
              </p>
            </div>
          </ScrollReveal>
          <Link
            href="/register/business"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-white px-5 text-sm font-semibold text-brand-700 shadow-sm transition-colors hover:bg-brand-50"
          >
            <span>Get Started Free</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <HowItWorks />
      <CTASection />
    </>
  );
}

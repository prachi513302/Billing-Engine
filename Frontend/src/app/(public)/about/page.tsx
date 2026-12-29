import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  Zap,
} from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';
import { CTASection } from '@/components/public/CTASection';
import { PageHero } from '@/components/public/PageHero';

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Learn how BillSphere builds reliable, GST-ready billing infrastructure for modern SaaS and service businesses.',
};

const VALUES = [
  {
    icon: Target,
    title: 'Precision by Default',
    description:
      'Every subtotal, tax rate, credit note, and renewal date is computed consistently so finance teams never chase spreadsheet drift.',
  },
  {
    icon: Zap,
    title: 'Automation Without Friction',
    description:
      'Repetitive invoicing, status tracking, and PDF generation happen automatically while humans stay in full control of exceptions.',
  },
  {
    icon: ShieldCheck,
    title: 'Security & Auditability',
    description:
      'Role-based workspaces, invitation verification, and clear lifecycle histories keep sensitive billing records protected.',
  },
  {
    icon: Layers,
    title: 'Built to Grow With You',
    description:
      'From your first 25 customers to hundreds of business workspaces, BillSphere scales cleanly without re-architecting your billing stack.',
  },
] as const;

const PORTALS = [
  {
    icon: ShieldCheck,
    role: 'Super Admin',
    summary: 'Platform-wide governance across businesses, billing plans, invoices, and subscriptions.',
    points: [
      'Approve & monitor business workspaces',
      'Create and update commercial billing plans',
      'Oversee global invoice & renewal health',
    ],
  },
  {
    icon: Building2,
    role: 'Business Workspace',
    summary: 'Day-to-day billing control for founders, finance leads, and operations teams.',
    points: [
      'Onboard customers via verified invitations',
      'Issue PDF invoices & credit notes',
      'Track paid, partial & overdue receivables',
    ],
  },
  {
    icon: UserCheck,
    role: 'Customer Portal',
    summary: 'Self-service transparency for clients so they can review billing without emailing support.',
    points: [
      'View active subscriptions & renewal dates',
      'Check invoice statuses at any time',
      'Download GST-ready PDF invoices',
    ],
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About BillSphere"
        title="Built to make commercial billing"
        highlight="effortless"
        description="We believe growing businesses should spend their energy building great products and serving customers—not reconciling manual invoices and chasing renewal spreadsheets."
      >
        <Link
          href="/register/business"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700"
        >
          <span>Create Workspace</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/services"
          className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-800 transition-colors hover:border-brand-200 hover:bg-brand-50/40 hover:text-brand-700"
        >
          Explore Services
        </Link>
      </PageHero>

      {/* Mission section */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <ScrollReveal direction="right" className="lg:col-span-6 space-y-5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Our Mission
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                One dependable engine for the entire revenue lifecycle
              </h2>
              <p className="text-base leading-relaxed text-slate-600">
                Most teams stitch together separate tools for plan definitions,
                tax calculations, PDF generation, subscription renewals, and
                customer portals. BillSphere brings those workflows together
                inside a clean, role-aware Billing Engine as a Service.
              </p>
              <p className="text-base leading-relaxed text-slate-600">
                Whether you manage recurring SaaS plans or high-volume service
                retainers, our architecture keeps every invoice, adjustment, and
                subscription event consistent and easy to audit.
              </p>
            </ScrollReveal>

            <ScrollReveal direction="left" delay={0.08} className="lg:col-span-6">
              <div className="grid grid-cols-2 gap-4">
                {[
                  { value: '99.98%', label: 'Target Platform Uptime' },
                  { value: '7 States', label: 'Invoice Lifecycle Tracking' },
                  { value: '3 Roles', label: 'Dedicated User Portals' },
                  { value: '18% GST', label: 'Automated Tax Readiness' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white to-brand-50/40 p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                  >
                    <p className="text-2xl font-bold tabular-nums tracking-tight text-brand-700 sm:text-3xl">
                      {stat.value}
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-slate-600">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="border-y border-slate-200/70 bg-slate-50/50 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
              Our Principles
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              Engineering discipline behind every invoice
            </h2>
          </ScrollReveal>

          <StaggerContainer
            staggerDelay={0.08}
            className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {VALUES.map((val) => {
              const Icon = val.icon;
              return (
                <StaggerItem key={val.title}>
                  <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-200/70">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-navy-900">
                      {val.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {val.description}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </div>
      </section>

      {/* Ecosystem */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
              Multi-Role Ecosystem
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
              Tailored workspaces for every stakeholder
            </h2>
          </ScrollReveal>

          <StaggerContainer
            staggerDelay={0.08}
            className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3"
          >
            {PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <StaggerItem key={portal.role}>
                  <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white shadow-sm">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold text-navy-900">
                      {portal.role}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {portal.summary}
                    </p>
                    <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-5 text-sm text-slate-700">
                      {portal.points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5">
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </div>
      </section>

      <CTASection />
    </>
  );
}

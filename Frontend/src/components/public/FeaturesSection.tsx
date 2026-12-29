import {
  CheckCircle2,
  FileDown,
  Lock,
  MailCheck,
  Repeat,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';

const LIFECYCLE_STAGES = [
  { label: 'Draft', count: '14', tone: 'bg-slate-100 text-slate-700 border-slate-200' },
  { label: 'Issued', count: '28', tone: 'bg-brand-50 text-brand-700 border-brand-200' },
  { label: 'Partial', count: '06', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  { label: 'Paid', count: '342', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
] as const;

const HIGHLIGHTS = [
  {
    icon: Repeat,
    title: 'Lifecycle Precision',
    description:
      'Every invoice and subscription follows strict status transitions—draft, issued, partially paid, paid, overdue, or cancelled—with zero guesswork.',
  },
  {
    icon: MailCheck,
    title: 'Instant PDF & Email Delivery',
    description:
      'Generate crisp, downloadable PDF invoices with automatic tax breakdowns and deliver them directly to customers on schedule.',
  },
  {
    icon: Lock,
    title: 'Verified Multi-Role Security',
    description:
      'Invitation-token customer onboarding, protected JWT refresh flows, and separate workspaces for Super Admin, Business, and Customer roles.',
  },
] as const;

export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="relative overflow-hidden border-y border-slate-200/70 bg-gradient-to-b from-slate-50/80 via-white to-blue-50/40 py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <ScrollReveal direction="right" className="lg:col-span-6">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Key Features
            </p>
            <h2
              id="features-heading"
              className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl"
            >
              Built for accuracy from draft invoice to reconciled payout
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              BillSphere combines commercial-grade billing logic with an
              intuitive interface so finance teams, founders, and customers all
              work from the same source of truth.
            </p>

            <ul className="mt-7 space-y-3.5">
              {[
                'One-click plan upgrades, downgrades, renewals, and cancellations',
                'Dedicated buckets for Draft, Issued, Unpaid, Partially Paid, Paid & Overdue invoices',
                'Instant credit note issuance with full reference tracking',
                'Centralized Super Admin visibility across all onboarded businesses',
              ].map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-3 text-sm font-medium text-navy-800"
                >
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </ScrollReveal>

          <ScrollReveal direction="left" delay={0.08} className="lg:col-span-6">
            <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_24px_60px_-24px_rgba(37,99,235,0.18)] sm:p-8">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-sm font-semibold text-navy-900">
                    Invoice Lifecycle Pipeline
                  </p>
                  <p className="text-xs text-slate-500">
                    Real-time bucket counts &amp; automated status sync
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Audit Ready
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {LIFECYCLE_STAGES.map((stage) => (
                  <div
                    key={stage.label}
                    className={`rounded-2xl border p-3.5 text-center ${stage.tone}`}
                  >
                    <p className="text-2xl font-bold tabular-nums">
                      {stage.count}
                    </p>
                    <p className="mt-1 text-xs font-semibold">{stage.label}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 space-y-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-navy-800">
                    Sample Generated PDF &middot; INV-2026-1042
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                    <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                    PDF Ready
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-lg bg-white p-2.5 border border-slate-200/70">
                    <p className="text-slate-500">Subtotal</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-navy-900">
                      ₹41,101.69
                    </p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5 border border-slate-200/70">
                    <p className="text-slate-500">GST (18%)</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-navy-900">
                      ₹7,398.31
                    </p>
                  </div>
                  <div className="rounded-lg bg-brand-600 p-2.5 text-white">
                    <p className="text-blue-100">Total Due</p>
                    <p className="mt-0.5 font-bold tabular-nums">₹48,500.00</p>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>

        <StaggerContainer
          staggerDelay={0.08}
          className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3"
        >
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.title}>
                <div className="h-full rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-200/70">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-navy-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
      </div>
    </section>
  );
}

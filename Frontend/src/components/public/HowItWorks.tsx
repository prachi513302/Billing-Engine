import { Building2, LineChart, Send, SlidersHorizontal } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';

const STEPS = [
  {
    step: '01',
    icon: Building2,
    title: 'Register Your Workspace',
    description:
      'Set up your business account with verified GST details and configure role-based access in minutes.',
  },
  {
    step: '02',
    icon: SlidersHorizontal,
    title: 'Define Billing Plans',
    description:
      'Create flexible monthly or annual plans, pricing tiers, tax rates, and renewal rules tailored to your customers.',
  },
  {
    step: '03',
    icon: Send,
    title: 'Invite & Bill Automatically',
    description:
      'Onboard customers with verified invitation tokens and let BillSphere issue recurring PDF invoices automatically.',
  },
  {
    step: '04',
    icon: LineChart,
    title: 'Track & Reconcile Revenue',
    description:
      'Monitor paid, partial, and overdue buckets, issue credit notes when needed, and track growth from live dashboards.',
  },
] as const;

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="bg-white py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
            How It Works
          </p>
          <h2
            id="how-it-works-heading"
            className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl"
          >
            Go from signup to automated billing in four steps
          </h2>
          <p className="mt-4 text-base text-slate-600">
            No complex setup or months of custom engineering. Launch your
            commercial billing workflow in an afternoon.
          </p>
        </ScrollReveal>

        <div className="relative mt-14">
          {/* Desktop horizontal connector */}
          <div
            className="pointer-events-none hidden lg:block absolute top-11 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-brand-200 via-brand-400 to-brand-200"
            aria-hidden="true"
          />

          <StaggerContainer
            staggerDelay={0.09}
            className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4"
          >
            {STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.step}>
                  <div className="relative flex flex-col items-center text-center">
                    <div className="relative z-10 flex h-[88px] w-[88px] items-center justify-center rounded-2xl border border-brand-200/80 bg-gradient-to-br from-brand-50 to-white shadow-[0_12px_30px_-14px_rgba(37,99,235,0.28)]">
                      <Icon className="h-7 w-7 text-brand-600" aria-hidden="true" />
                      <span className="absolute -right-2 -top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white shadow-sm">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-6 text-lg font-semibold text-navy-900">
                      {item.title}
                    </h3>
                    <p className="mt-2 max-w-[260px] text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </div>
      </div>
    </section>
  );
}

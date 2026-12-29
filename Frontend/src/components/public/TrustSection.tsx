import { Building2, Layers, Shield, TrendingUp } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';

const PARTNERS = [
  'Northstar Cloud',
  'Meridian Labs',
  'Vertex Logistics',
  'Finova Systems',
  'Bluepeak Retail',
  'Apex Studios',
] as const;

const METRICS = [
  {
    icon: Shield,
    value: '99.98%',
    label: 'Billing Engine Uptime',
  },
  {
    icon: TrendingUp,
    value: '10×',
    label: 'Faster Invoice Cycles',
  },
  {
    icon: Layers,
    value: '18%',
    label: 'Automated GST Engine',
  },
  {
    icon: Building2,
    value: '500+',
    label: 'Workspaces Powered',
  },
] as const;

export function TrustSection() {
  return (
    <section
      aria-labelledby="trust-heading"
      className="border-y border-slate-200/70 bg-slate-50/50 py-14 sm:py-16"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="text-center">
          <h2
            id="trust-heading"
            className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500"
          >
            Trusted by growing businesses &amp; finance teams
          </h2>
        </ScrollReveal>

        <StaggerContainer className="mt-8 grid grid-cols-2 items-center gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {PARTNERS.map((brand) => (
            <StaggerItem key={brand} className="flex justify-center">
              <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-400 transition-colors hover:text-slate-700">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-200/70 text-[10px] font-bold text-slate-600"
                  aria-hidden="true"
                >
                  {brand
                    .split(' ')
                    .map((w) => w[0])
                    .join('')}
                </span>
                {brand}
              </span>
            </StaggerItem>
          ))}
        </StaggerContainer>

        <StaggerContainer
          staggerDelay={0.07}
          className="mt-12 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4"
        >
          {METRICS.map((metric) => {
            const Icon = metric.icon;
            return (
              <StaggerItem key={metric.label}>
                <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-4 py-6 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-2xl font-bold tabular-nums tracking-tight text-navy-900 sm:text-3xl">
                    {metric.value}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {metric.label}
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

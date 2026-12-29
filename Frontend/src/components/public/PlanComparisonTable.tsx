'use client';

import Link from 'next/link';
import { ArrowRight, Check, Minus } from 'lucide-react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import { cn } from '@/components/ui/cn';
import { usePublicPlans } from '@/hooks/use-public-plans';
import { formatPlanPrice, type PublicPlan } from '@/lib/public-plans-api';
import {
  PLAN_FEATURE_DEFINITIONS,
  formatBillingCycles,
  formatLimit,
  formatStorageLimit,
} from '@/types/admin/admin-plan.types';

function CellValue({ value }: { value: string | boolean }) {
  if (value === true) {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Check className="h-3.5 w-3.5" aria-label="Included" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center text-slate-300">
        <Minus className="h-4 w-4" aria-label="Not included" />
      </span>
    );
  }
  return <span className="text-sm font-medium text-navy-800">{value}</span>;
}

export function PlanComparisonTable({
  initialPlans,
}: {
  initialPlans?: PublicPlan[];
}) {
  const { data: plans = [] } = usePublicPlans(initialPlans);

  if (plans.length === 0) {
    return null;
  }

  const limitRows: Array<{ label: string; getValue: (p: PublicPlan) => string }> = [
    {
      label: 'Monthly price',
      getValue: (p) =>
        p.allowMonthly ? `${formatPlanPrice(p.monthlyPrice, p.currency)} / mo` : '—',
    },
    {
      label: 'Annual price',
      getValue: (p) =>
        p.allowAnnual ? `${formatPlanPrice(p.annualPrice, p.currency)} / yr` : '—',
    },
    {
      label: 'Billing cycles',
      getValue: (p) => formatBillingCycles(p.allowMonthly, p.allowAnnual),
    },
    {
      label: 'Free trial',
      getValue: (p) => (p.trialDays > 0 ? `${p.trialDays} days` : 'None'),
    },
    { label: 'Team users', getValue: (p) => formatLimit(p.maxUsers) },
    { label: 'Clients', getValue: (p) => formatLimit(p.maxClients) },
    { label: 'Invoices per month', getValue: (p) => formatLimit(p.maxInvoices) },
    { label: 'Storage limit', getValue: (p) => formatStorageLimit(p.maxStorageMb) },
  ];

  return (
    <section className="bg-white py-16 sm:py-24">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
            Compare plans side by side
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Every active plan, limit, price, and included service synced directly
            with BillSphere Plan Management.
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.08} className="mt-10">
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <caption className="sr-only">
                Feature and pricing comparison across active BillSphere plans
              </caption>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  <th
                    scope="col"
                    className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Capability
                  </th>
                  {plans.map((plan) => (
                    <th
                      key={plan.id}
                      scope="col"
                      className={cn(
                        'px-6 py-4 text-center text-sm',
                        plan.isPopular
                          ? 'bg-brand-50/70 font-bold text-brand-700'
                          : 'font-semibold text-navy-900',
                      )}
                    >
                      {plan.displayName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {limitRows.map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/50">
                    <th
                      scope="row"
                      className="px-6 py-3.5 text-sm font-medium text-navy-800"
                    >
                      {row.label}
                    </th>
                    {plans.map((plan) => (
                      <td
                        key={plan.id}
                        className={cn(
                          'px-6 py-3.5 text-center',
                          plan.isPopular && 'bg-brand-50/35',
                        )}
                      >
                        <CellValue value={row.getValue(plan)} />
                      </td>
                    ))}
                  </tr>
                ))}

                <tr className="bg-slate-50/70">
                  <th
                    colSpan={plans.length + 1}
                    scope="colgroup"
                    className="px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Included Services
                  </th>
                </tr>

                {PLAN_FEATURE_DEFINITIONS.map((feat) => (
                  <tr key={feat.key} className="hover:bg-slate-50/50">
                    <th
                      scope="row"
                      className="px-6 py-3.5 text-sm font-medium text-navy-800"
                    >
                      {feat.label}
                    </th>
                    {plans.map((plan) => (
                      <td
                        key={plan.id}
                        className={cn(
                          'px-6 py-3.5 text-center',
                          plan.isPopular && 'bg-brand-50/35',
                        )}
                      >
                        <CellValue value={Boolean(plan.features?.[feat.key])} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 text-center">
            <p className="text-sm text-slate-600">
              Have questions about billing cycles or annual savings?{' '}
              <Link
                href="/faq"
                className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700"
              >
                <span>Read our FAQ</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

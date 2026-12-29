'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ScrollReveal } from '@/components/animations/ScrollReveal';
import {
  StaggerContainer,
  StaggerItem,
} from '@/components/animations/StaggerContainer';
import { cn } from '@/components/ui/cn';
import { usePublicPlans } from '@/hooks/use-public-plans';
import {
  calculateAnnualSavingsPercent,
  formatPlanPrice,
  type PublicPlan,
} from '@/lib/public-plans-api';
import {
  PLAN_FEATURE_DEFINITIONS,
  formatLimit,
  formatStorageLimit,
} from '@/types/admin/admin-plan.types';

const INITIAL_VISIBLE_FEATURES = 8;

function getGridClass(count: number): string {
  if (count === 1) return 'mx-auto grid max-w-md grid-cols-1 gap-6';
  if (count === 2) return 'mx-auto grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2 lg:items-stretch';
  return 'grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-stretch';
}

function PricingCardsSkeleton() {
  return (
    <div
      className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3"
      aria-label="Loading pricing plans"
      aria-busy="true"
    >
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={idx}
          className="flex h-[500px] flex-col rounded-3xl border border-slate-200/90 bg-white p-7 sm:p-8 animate-pulse"
        >
          <div className="h-6 w-28 rounded-md bg-slate-200" />
          <div className="mt-3 h-4 w-full rounded bg-slate-100" />
          <div className="mt-2 h-4 w-3/4 rounded bg-slate-100" />
          <div className="mt-7 h-10 w-36 rounded-md bg-slate-200" />
          <div className="mt-2 h-4 w-44 rounded bg-slate-100" />
          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-slate-100 pt-5">
            <div className="h-10 rounded-lg bg-slate-100" />
            <div className="h-10 rounded-lg bg-slate-100" />
          </div>
          <div className="mt-6 flex-1 space-y-3 border-t border-slate-100 pt-5">
            {Array.from({ length: 5 }).map((__, fIdx) => (
              <div key={fIdx} className="h-4 w-5/6 rounded bg-slate-100" />
            ))}
          </div>
          <div className="mt-7 h-11 w-full rounded-xl bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

export interface PricingSectionProps {
  showHeading?: boolean;
  initialPlans?: PublicPlan[];
}

export function PricingSection({
  showHeading = true,
  initialPlans,
}: PricingSectionProps) {
  const { data: plans = [], isLoading, isError, refetch, isFetching } = usePublicPlans(initialPlans);
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [expandedPlanIds, setExpandedPlanIds] = useState<Record<string, boolean>>({});

  const hasMonthlyPlans = useMemo(() => plans.some((p) => p.allowMonthly), [plans]);
  const hasAnnualPlans = useMemo(() => plans.some((p) => p.allowAnnual), [plans]);

  const maxAnnualSavings = useMemo(() => {
    let best = 0;
    for (const plan of plans) {
      if (plan.allowMonthly && plan.allowAnnual) {
        const savings = calculateAnnualSavingsPercent(plan.monthlyPrice, plan.annualPrice);
        if (savings > best) best = savings;
      }
    }
    return best;
  }, [plans]);

  // Ensure selected billing cycle is always available when plans only allow one cycle.
  useEffect(() => {
    if (plans.length === 0) return;
    if (billing === 'monthly' && !hasMonthlyPlans && hasAnnualPlans) {
      setBilling('annual');
    } else if (billing === 'annual' && !hasAnnualPlans && hasMonthlyPlans) {
      setBilling('monthly');
    }
  }, [billing, hasAnnualPlans, hasMonthlyPlans, plans.length]);

  const toggleExpand = (planId: string) => {
    setExpandedPlanIds((prev) => ({ ...prev, [planId]: !prev[planId] }));
  };

  return (
    <section
      id="pricing"
      aria-labelledby={showHeading ? 'pricing-heading' : undefined}
      className="border-y border-slate-200/70 bg-slate-50/50 py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {showHeading && (
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">
              Pricing Plans
            </p>
            <h2
              id="pricing-heading"
              className="mt-3 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl"
            >
              Transparent pricing that scales with your revenue
            </h2>
            <p className="mt-4 text-base text-slate-600">
              Choose the plan that fits your business today and upgrade anytime
              as your customer base and billing volume grow.
            </p>
          </ScrollReveal>
        )}

        {/* Billing period switch */}
        {plans.length > 0 && hasMonthlyPlans && hasAnnualPlans && (
          <div
            className={cn(
              'flex items-center justify-center',
              showHeading ? 'mt-9' : 'mt-0',
            )}
          >
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
            >
              {(['monthly', 'annual'] as const).map((cycle) => {
                const active = billing === cycle;
                return (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setBilling(cycle)}
                    aria-pressed={active}
                    className={cn(
                      'relative inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 sm:text-sm',
                      active ? 'text-white' : 'text-slate-600 hover:text-navy-900',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="pricing-billing-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-lg bg-brand-600 shadow-sm"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 capitalize">{cycle}</span>
                    {cycle === 'annual' && maxAnnualSavings > 0 && (
                      <span
                        className={cn(
                          'relative z-10 rounded-full px-2 py-0.5 text-[10px] font-bold',
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-50 text-emerald-700',
                        )}
                      >
                        Save up to {maxAnnualSavings}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isLoading && plans.length === 0 ? (
          <PricingCardsSkeleton />
        ) : isError && plans.length === 0 ? (
          <div
            role="alert"
            className="mx-auto mt-12 max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm"
          >
            <AlertCircle
              className="mx-auto h-8 w-8 text-red-500"
              aria-hidden="true"
            />
            <h3 className="mt-3 text-base font-semibold text-navy-900">
              Unable to load pricing plans
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Please try again in a moment to view our latest plans and pricing.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <RefreshCw
                className={cn('h-4 w-4', isFetching && 'animate-spin')}
                aria-hidden="true"
              />
              <span>Retry</span>
            </button>
          </div>
        ) : plans.length === 0 ? (
          <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h3 className="text-base font-semibold text-navy-900">
              No active plans available right now
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Please contact our team for current subscription pricing.
            </p>
            <Link
              href="/contact"
              className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              <span>Contact Sales</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <StaggerContainer
            staggerDelay={0.08}
            className={cn('mt-12', getGridClass(plans.length))}
          >
            {plans.map((plan) => {
              const effectiveCycle: 'monthly' | 'annual' =
                billing === 'annual'
                  ? plan.allowAnnual
                    ? 'annual'
                    : 'monthly'
                  : plan.allowMonthly
                    ? 'monthly'
                    : 'annual';

              const amount =
                effectiveCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
              const formattedPrice = formatPlanPrice(amount, plan.currency);
              const periodLabel = effectiveCycle === 'annual' ? '/ year' : '/ month';

              const savingsPercent =
                effectiveCycle === 'annual' && plan.allowMonthly && plan.allowAnnual
                  ? calculateAnnualSavingsPercent(plan.monthlyPrice, plan.annualPrice)
                  : 0;

              const enabledFeatures = PLAN_FEATURE_DEFINITIONS.filter((f) =>
                Boolean(plan.features?.[f.key]),
              );
              const isExpanded = Boolean(expandedPlanIds[plan.id]);
              const visibleFeatures = isExpanded
                ? enabledFeatures
                : enabledFeatures.slice(0, INITIAL_VISIBLE_FEATURES);
              const hiddenCount = enabledFeatures.length - INITIAL_VISIBLE_FEATURES;

              const isCycleFallback =
                (billing === 'annual' && !plan.allowAnnual) ||
                (billing === 'monthly' && !plan.allowMonthly);

              return (
                <StaggerItem key={plan.id} className="flex">
                  <motion.div
                    whileHover={{ y: -4 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className={cn(
                      'relative flex w-full flex-col rounded-3xl bg-white p-7 transition-shadow sm:p-8',
                      plan.isPopular
                        ? 'border-2 border-brand-600 shadow-[0_24px_60px_-24px_rgba(37,99,235,0.35)]'
                        : 'border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)]',
                    )}
                  >
                    {plan.isPopular && (
                      <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3.5 py-1 text-xs font-semibold text-white shadow-sm">
                        Most Popular
                      </span>
                    )}

                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-semibold text-navy-900">
                        {plan.displayName}
                      </h3>
                      {plan.trialDays > 0 && (
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {plan.trialDays}-day free trial
                        </span>
                      )}
                    </div>

                    <p className="mt-2 min-h-[40px] text-sm text-slate-600">
                      {plan.description || 'Flexible billing plan managed by BillSphere.'}
                    </p>

                    <div className="mt-6 flex flex-wrap items-baseline gap-1.5">
                      <span className="text-4xl font-bold tabular-nums tracking-tight text-navy-900">
                        {formattedPrice}
                      </span>
                      <span className="text-sm font-medium text-slate-500">
                        {periodLabel}
                      </span>
                    </div>

                    <div className="mt-1.5 min-h-[20px] text-xs text-slate-500">
                      {effectiveCycle === 'annual' ? (
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span>
                            Equivalent to{' '}
                            <span className="font-medium text-navy-800">
                              {formatPlanPrice(
                                Math.round((plan.annualPrice / 12) * 100) / 100,
                                plan.currency,
                              )}
                              /mo
                            </span>
                          </span>
                          {savingsPercent > 0 && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Save {savingsPercent}%
                            </span>
                          )}
                          {isCycleFallback && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              Annual only
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          <span>
                            {plan.monthlyPrice === 0
                              ? 'Free forever'
                              : 'Billed monthly, cancel anytime'}
                          </span>
                          {isCycleFallback && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              Monthly only
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    {/* Usage limits */}
                    <div className="mt-6 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs">
                      <div>
                        <p className="text-[11px] text-slate-500">Team Users</p>
                        <p className="font-semibold text-navy-900">
                          {formatLimit(plan.maxUsers)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Clients</p>
                        <p className="font-semibold text-navy-900">
                          {formatLimit(plan.maxClients)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Invoices</p>
                        <p className="font-semibold text-navy-900">
                          {formatLimit(plan.maxInvoices, '/mo')}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Storage</p>
                        <p className="font-semibold text-navy-900">
                          {formatStorageLimit(plan.maxStorageMb)}
                        </p>
                      </div>
                    </div>

                    {/* Included features */}
                    <div className="mt-6 flex-1 border-t border-slate-100 pt-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {enabledFeatures.length} Included{' '}
                        {enabledFeatures.length === 1 ? 'Service' : 'Services'}
                      </p>
                      <ul className="mt-3.5 space-y-2.5 text-sm text-slate-700">
                        {visibleFeatures.map((feat) => (
                          <li key={feat.key} className="flex items-start gap-2.5">
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
                              aria-hidden="true"
                            />
                            <span>{feat.label}</span>
                          </li>
                        ))}
                      </ul>
                      {hiddenCount > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(plan.id)}
                          aria-expanded={isExpanded}
                          className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 rounded"
                        >
                          {isExpanded ? (
                            <>
                              <span>Show fewer services</span>
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              <span>+ {hiddenCount} more services</span>
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="mt-auto pt-7">
                      <Link
                        href={`/register/business?plan=${encodeURIComponent(plan.name)}&billing=${effectiveCycle}`}
                        aria-label={`Get Started with ${plan.displayName} plan`}
                        className={cn(
                          'inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/45 focus-visible:ring-offset-2',
                          plan.isPopular
                            ? 'bg-brand-600 text-white shadow-[0_8px_22px_-8px_rgba(37,99,235,0.6)] hover:bg-brand-700'
                            : 'border border-slate-200 bg-slate-50 text-navy-900 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700',
                        )}
                      >
                        <span>Get Started</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </motion.div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        )}
      </div>
    </section>
  );
}

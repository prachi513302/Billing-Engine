'use client';

import React from 'react';
import Link from 'next/link';
import { Check, Crown, Edit3, Eye, Minus, Sparkles, Zap } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { formatINR } from '@/types/admin-dashboard.types';
import {
  PLAN_FEATURE_DEFINITIONS,
  formatLimit,
  type Plan,
} from '@/types/admin/admin-plan.types';
import { PlanStatusBadge } from './PlanStatusBadge';

export interface PlanCardsProps {
  plans: Plan[];
  isLoading: boolean;
}

function getTierMeta(plan: Plan) {
  const key = plan.name.toLowerCase();
  if (key === 'basic' || key === 'starter') {
    return {
      rank: 1,
      badge: 'Starter',
      tagline: 'Essential Billing',
      subtitle: 'For startups and small businesses.',
      accentBar: 'bg-[#2563EB]',
      badgeClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
      cardClass: 'border-slate-200 hover:border-[#93C5FD]',
      headerIcon: Zap,
      includedHeading: 'Included services:',
      showTier: 'basic' as const,
      summary: '9 services included',
    };
  }
  if (key === 'pro' || key === 'professional') {
    return {
      rank: 2,
      badge: 'Popular',
      tagline: 'Advanced Billing',
      subtitle: 'For growing businesses and SaaS companies.',
      accentBar: 'bg-[#1E3A8A]',
      badgeClass: 'bg-[#1E3A8A] text-[#FFFFFF] border-[#1E3A8A]',
      cardClass: 'border-[#2563EB] ring-1 ring-[#2563EB]/20 shadow-[0_12px_32px_-12px_rgba(37,99,235,0.25)]',
      headerIcon: Sparkles,
      includedHeading: 'Everything in Basic, plus:',
      showTier: 'pro' as const,
      summary: '21 services included (9 Basic + 12 Pro)',
    };
  }
  if (key === 'enterprise') {
    return {
      rank: 3,
      badge: 'Advanced',
      tagline: 'Complete Billing',
      subtitle: 'For large organizations and complex billing operations.',
      accentBar: 'bg-emerald-600',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      cardClass: 'border-slate-200 hover:border-emerald-300',
      headerIcon: Crown,
      includedHeading: 'Everything in Pro, plus:',
      showTier: 'enterprise' as const,
      summary: '25 services included (all services)',
    };
  }
  return {
    rank: 99,
    badge: plan.status === 'ACTIVE' ? 'Plan' : 'Inactive',
    tagline: plan.displayName,
    subtitle: plan.description || 'Custom BillSphere billing plan.',
    accentBar: 'bg-[#2563EB]',
    badgeClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
    cardClass: 'border-slate-200 hover:border-[#93C5FD]',
    headerIcon: Zap,
    includedHeading: 'Included services:',
    showTier: 'all' as const,
    summary: `${PLAN_FEATURE_DEFINITIONS.filter((f) => plan.features[f.key]).length} services included`,
  };
}

export function PlanCards({ plans, isLoading }: PlanCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-[460px] rounded-2xl border border-slate-200 bg-[#FFFFFF] p-6 animate-pulse space-y-4"
          >
            <div className="h-5 w-24 rounded bg-slate-200" />
            <div className="h-8 w-36 rounded bg-slate-200" />
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="space-y-2.5 pt-4">
              {Array.from({ length: 6 }).map((__, i) => (
                <div key={i} className="h-4 w-4/5 rounded bg-slate-100" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (plans.length === 0) return null;

  const sortedPlans = [...plans].sort((a, b) => getTierMeta(a).rank - getTierMeta(b).rank);
  const basicPlan = sortedPlans.find((p) => p.name.toLowerCase() === 'basic');
  const proPlan = sortedPlans.find((p) => p.name.toLowerCase() === 'pro');
  const enterprisePlan = sortedPlans.find((p) => p.name.toLowerCase() === 'enterprise');
  const showComparison = Boolean(basicPlan && proPlan && enterprisePlan);

  return (
    <div className="space-y-6">
      {/* 3-Column Pricing Plan Cards */}
      <section aria-label="Subscription Plan Cards" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {sortedPlans.map((plan) => {
          const meta = getTierMeta(plan);
          const Icon = meta.headerIcon;
          const totalEnabled = PLAN_FEATURE_DEFINITIONS.filter((f) => plan.features[f.key]).length;
          const visibleFeatures =
            meta.showTier === 'all'
              ? PLAN_FEATURE_DEFINITIONS.filter((f) => plan.features[f.key])
              : PLAN_FEATURE_DEFINITIONS.filter(
                  (f) => f.tier === meta.showTier && plan.features[f.key],
                );

          return (
            <article
              key={plan.id}
              className={cn(
                'relative flex flex-col overflow-hidden rounded-2xl border bg-[#FFFFFF] shadow-[0_2px_12px_-4px_rgba(15,23,42,0.08)] transition-all duration-200 hover:-translate-y-0.5',
                meta.cardClass,
              )}
            >
              <div className={cn('h-1.5 w-full', meta.accentBar)} aria-hidden="true" />

              <div className="flex flex-1 flex-col p-6 space-y-5">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide',
                          meta.badgeClass,
                        )}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        {meta.badge}
                      </span>
                      <PlanStatusBadge status={plan.status} />
                    </div>
                    <h3 className="pt-1 text-2xl font-extrabold tracking-tight text-[#000000]">
                      {plan.displayName}
                    </h3>
                    <p className="text-sm font-semibold text-[#2563EB]">{meta.tagline}</p>
                    <p className="text-xs text-[#000000] leading-relaxed">{meta.subtitle}</p>
                  </div>
                </div>

                {/* Pricing */}
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold tracking-tight text-[#000000] tabular-nums">
                      {formatINR(plan.monthlyPrice)}
                    </span>
                    <span className="text-xs font-medium text-[#000000]">/month</span>
                  </div>
                  {plan.allowAnnual && (
                    <p className="mt-1 text-xs text-[#000000]">
                      or <span className="font-semibold">{formatINR(plan.annualPrice)}</span>/year
                      {plan.trialDays > 0 ? ` · ${plan.trialDays}-day free trial` : ''}
                    </p>
                  )}
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-3 text-center">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[#000000]">Users</p>
                      <p className="text-xs font-bold text-[#2563EB]">
                        {formatLimit(plan.maxUsers)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[#000000]">Clients</p>
                      <p className="text-xs font-bold text-[#2563EB]">
                        {formatLimit(plan.maxClients)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[#000000]">Invoices</p>
                      <p className="text-xs font-bold text-[#2563EB]">
                        {formatLimit(plan.maxInvoices, '/mo')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Included Services */}
                <div className="flex-1 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#000000]">
                      {meta.includedHeading}
                    </p>
                    <span className="rounded-full bg-[#EFF6FF] border border-[#DBEAFE] px-2 py-0.5 text-[10px] font-bold text-[#2563EB]">
                      {totalEnabled} services
                    </span>
                  </div>
                  <ul className="space-y-2.5">
                    {visibleFeatures.map((feat) => (
                      <li key={feat.key} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                          <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#000000] leading-snug">
                            {feat.label}
                          </p>
                          <p className="text-[11px] text-[#000000] leading-snug">
                            {feat.description}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="pt-2 text-xs font-semibold text-[#1D4ED8]">{meta.summary}</p>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4">
                  <Link
                    href={`/dashboard/admin/plans/${plan.id}`}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#FFFFFF] text-xs font-semibold text-[#000000] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View Details</span>
                  </Link>
                  <Link
                    href={`/dashboard/admin/plans/${plan.id}/edit`}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] text-xs font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] transition-colors"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Plan</span>
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Complete Service Distribution (25 Services) Matrix */}
      {showComparison && basicPlan && proPlan && enterprisePlan && (
        <section className="rounded-2xl border border-slate-200 bg-[#FFFFFF] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] overflow-hidden">
          <div className="border-b border-slate-100 px-5 sm:px-6 py-4">
            <h3 className="text-base font-bold text-[#000000]">
              Complete Service Distribution (25 Services)
            </h3>
            <p className="text-xs text-[#000000] mt-0.5">
              Side-by-side comparison of billing services included in Basic, Pro, and Enterprise
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-[#000000] border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3 w-14">No.</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3 text-center w-32">Basic</th>
                  <th className="px-4 py-3 text-center w-32 bg-[#EFF6FF]/60 text-[#1D4ED8]">
                    Pro
                  </th>
                  <th className="px-5 py-3 text-center w-32">Enterprise</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PLAN_FEATURE_DEFINITIONS.map((feat) => {
                  const hasBasic = Boolean(basicPlan.features[feat.key]);
                  const hasPro = Boolean(proPlan.features[feat.key]);
                  const hasEnterprise = Boolean(enterprisePlan.features[feat.key]);
                  return (
                    <tr key={feat.key} className="hover:bg-slate-50/70">
                      <td className="px-5 py-2.5 text-xs font-semibold text-[#000000]">
                        {feat.number}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="text-xs font-semibold text-[#000000]">{feat.label}</span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {hasBasic ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-label="Included" />
                          </span>
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Not included" />
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center bg-[#EFF6FF]/35">
                        {hasPro ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2563EB] text-[#FFFFFF]">
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-label="Included" />
                          </span>
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Not included" />
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-center">
                        {hasEnterprise ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-label="Included" />
                          </span>
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Not included" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

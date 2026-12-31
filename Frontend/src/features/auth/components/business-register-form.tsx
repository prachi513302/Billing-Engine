'use client';

import React from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { usePublicPlans } from '@/hooks/use-public-plans';
import { formatPlanPrice, type PublicPlan } from '@/lib/public-plans-api';
import { BusinessRegistrationForm } from './business-registration-form';

export interface BusinessRegisterFormProps {
  selectedPlan?: string;
  selectedBilling?: 'monthly' | 'annual';
  initialPlans?: PublicPlan[];
}

export function BusinessRegisterForm({
  selectedPlan,
  selectedBilling = 'monthly',
  initialPlans,
}: BusinessRegisterFormProps = {}) {
  const { data: plans = [] } = usePublicPlans(initialPlans);
  const normalizedSelected = selectedPlan?.trim().toLowerCase();

  const planInfo = normalizedSelected
    ? plans.find(
        (p) =>
          p.name.toLowerCase() === normalizedSelected ||
          p.id.toLowerCase() === normalizedSelected,
      ) ?? null
    : null;

  const effectiveCycle: 'monthly' | 'annual' = planInfo
    ? selectedBilling === 'annual'
      ? planInfo.allowAnnual
        ? 'annual'
        : 'monthly'
      : planInfo.allowMonthly
        ? 'monthly'
        : 'annual'
    : selectedBilling;

  const formattedPlanPrice = planInfo
    ? effectiveCycle === 'annual'
      ? `${formatPlanPrice(planInfo.annualPrice, planInfo.currency)} / year`
      : `${formatPlanPrice(planInfo.monthlyPrice, planInfo.currency)} / month`
    : null;

  const checkoutPath = normalizedSelected
    ? `/dashboard/business/checkout?plan=${encodeURIComponent(normalizedSelected)}&billing=${effectiveCycle}`
    : undefined;

  return (
    <div className="mx-auto w-full max-w-[500px] space-y-6">
      {/* Selected Plan banner (shown when navigated from Pricing) */}
      {planInfo && formattedPlanPrice && (
        <div
          aria-label="Selected pricing plan"
          className="flex flex-col gap-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                Selected Plan
              </span>
              <span className="inline-flex items-center rounded-full bg-[#2563EB] px-2.5 py-0.5 text-xs font-semibold text-white">
                {planInfo.displayName}
              </span>
              <span className="text-sm font-semibold text-[#0F172A]">
                {formattedPlanPrice}
              </span>
            </div>
            {planInfo.description && (
              <p className="text-xs text-[#334155]">{planInfo.description}</p>
            )}
          </div>
          <Link
            href="/pricing"
            className="shrink-0 text-xs font-semibold text-[#2563EB] underline-offset-2 hover:text-[#1D4ED8] hover:underline"
          >
            Change plan
          </Link>
        </div>
      )}

      {/* Form Card */}
      <div className="w-full rounded-2xl border border-[#DBEAFE] bg-[#FFFFFF] p-7 sm:p-9 shadow-[0_12px_40px_-16px_rgba(37,99,235,0.16),0_2px_8px_-2px_rgba(37,99,235,0.06)]">
        <div className="mb-6 space-y-2.5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB]">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[#2563EB] leading-tight">
            Create Your Business Account
          </h1>
          <p className="text-sm leading-relaxed text-[#000000] max-w-md mx-auto">
            Start managing your business billing with BillSphere.
          </p>
        </div>

        <div className="mb-6 border-t border-[#DBEAFE]" />

        <BusinessRegistrationForm checkoutPath={checkoutPath} />

        <p className="mt-6 text-center text-sm text-[#000000]">
          Already have an account?{' '}
          <Link
            href={checkoutPath ? `/login?next=${encodeURIComponent(checkoutPath)}` : '/login'}
            className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

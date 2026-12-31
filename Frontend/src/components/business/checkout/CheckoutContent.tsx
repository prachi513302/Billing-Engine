'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useSubscriptionCheckout } from '@/hooks/useCheckout';
import { usePublicPlans } from '@/hooks/use-public-plans';
import { formatPlanPrice } from '@/lib/public-plans-api';
import type { BillingCycleValue } from '@/types/checkout.types';

export function CheckoutContent({ plan, billing }: { plan?: string; billing?: string }) {
  const isOwner = useAuthStore((s) => s.user?.role === 'BUSINESS_OWNER');
  const plans = usePublicPlans();
  const checkout = useSubscriptionCheckout();
  const [chosen, setChosen] = useState(plan?.toLowerCase() ?? '');
  const [cycle, setCycle] = useState<BillingCycleValue>(billing === 'annual' ? 'YEARLY' : 'MONTHLY');

  const selected = plans.data?.find((p) => p.name.toLowerCase() === chosen || p.id === chosen);
  const allowed = selected && (cycle === 'YEARLY' ? selected.allowAnnual : selected.allowMonthly);
  const priceOf = (p: NonNullable<typeof selected>) =>
    cycle === 'YEARLY' ? p.annualPrice : p.monthlyPrice;
  const done = checkout.data?.state === 'SUCCESS';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Buy or renew your plan</h2>
        <p className="mt-1 text-sm text-slate-600">
          One payment covers one billing period. Nothing is charged automatically.
        </p>
      </div>

      {!isOwner && <Alert variant="info">Only the business owner can pay for a plan.</Alert>}

      <div className="flex gap-2" role="group" aria-label="Billing cycle">
        {(['MONTHLY', 'YEARLY'] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={cycle === value ? 'primary' : 'outline'}
            onClick={() => {
              setCycle(value);
              checkout.reset();
            }}
          >
            {value === 'MONTHLY' ? 'Monthly' : 'Yearly'}
          </Button>
        ))}
      </div>

      {plans.isLoading ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading plans">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : plans.isError ? (
        <Alert variant="error">{extractAuthError(plans.error).message}</Alert>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {plans.data?.map((p) => {
            const isSelected = p.id === selected?.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={isSelected}
                disabled={checkout.isPending}
                onClick={() => {
                  setChosen(p.id);
                  checkout.reset();
                }}
                className={cn(
                  'rounded-2xl border bg-white p-5 text-left transition-colors',
                  isSelected ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20' : 'border-slate-200',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-slate-900">{p.displayName}</span>
                  {isSelected && <Check className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />}
                </span>
                <span className="mt-2 block text-2xl font-bold text-slate-900">
                  {formatPlanPrice(priceOf(p), p.currency)}
                </span>
                <span className="block text-xs text-slate-500">
                  per {cycle === 'YEARLY' ? 'year' : 'month'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <Card className="space-y-4 p-5">
          {checkout.isError && <Alert variant="error">{extractAuthError(checkout.error).message}</Alert>}
          {checkout.data && (
            <Alert
              variant={done ? 'success' : checkout.data.state === 'FAILED' ? 'error' : 'warning'}
            >
              {checkout.data.message}
            </Alert>
          )}
          {!allowed && (
            <Alert variant="info">This plan is not sold {cycle === 'YEARLY' ? 'yearly' : 'monthly'}.</Alert>
          )}
          <p className="text-xs text-slate-500">
            A renewal keeps your agreed price. The exact amount is shown in the payment window.
          </p>
          <div className="flex flex-wrap gap-3">
            {done ? (
              <Link href="/dashboard/business" className="text-sm font-semibold text-[#2563EB]">
                Go to dashboard
              </Link>
            ) : (
              <Button
                disabled={!isOwner || !allowed}
                isLoading={checkout.isPending}
                onClick={() => checkout.mutate({ planId: selected.id, billingCycle: cycle })}
              >
                Continue to payment
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

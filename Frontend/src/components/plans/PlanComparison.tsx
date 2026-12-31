'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useSubscriptionCheckout } from '@/hooks/useCheckout';
import { usePlanChange } from '@/hooks/usePlanChange';
import type { PlanOwner } from '@/services/plan-change.service';
import type { PlanChange, PlanOption, PlanOverview } from '@/types/plan-change.types';
import { ChangePlanDialog } from './ChangePlanDialog';
import { ACTION_LABELS, formatPeriod, formatPlanDate, formatPlanMoney } from './plan-format';

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Scheduled',
  AWAITING_PAYMENT: 'Waiting for payment',
  APPLIED: 'Done',
  CANCELLED: 'Cancelled',
  NEEDS_RECONCILIATION: 'Payment under review',
  RESOLVED: 'Resolved by support',
};

const SUBSCRIPTION_STATUS: Record<string, string> = {
  ACTIVE: 'Active',
  TRIAL: 'Free trial',
  PENDING: 'Waiting for payment',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
};

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function FeatureList({ features }: { features: string[] }) {
  return (
    <ul className="space-y-1.5">
      {features.map((feature) => (
        <li key={feature} className="flex items-start gap-2 text-sm text-slate-700">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          {feature}
        </li>
      ))}
    </ul>
  );
}

/** How a plan's monthly cost compares with the current one. */
function priceDifference(option: PlanOption, current: PlanOverview['current']): string | null {
  if (!current || option.isCurrent) return null;
  const difference = option.price / option.periodMonths - current.price / current.periodMonths;
  if (Math.abs(difference) < 0.5) return 'Same monthly cost as your plan';
  const amount = formatPlanMoney(Math.round(Math.abs(difference)));
  return `${amount} ${difference > 0 ? 'more' : 'less'} per month than your plan`;
}

/** Current subscription, pending change, plan cards and history, for either portal. */
export function PlanComparison({ owner }: { owner: PlanOwner }) {
  const { overview, quote, start, cancel } = usePlanChange(owner);
  const checkout = useSubscriptionCheckout();
  const plansRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<PlanOption | null>(null);
  const [cycle, setCycle] = useState<number | null>(null);

  if (overview.isLoading) {
    return (
      <div className="flex justify-center py-16" role="status" aria-label="Loading your plan">
        <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
      </div>
    );
  }
  if (overview.isError || !overview.data) {
    return <Alert variant="error">{extractAuthError(overview.error).message}</Alert>;
  }

  const data = overview.data;
  const { current, pending } = data;
  const buying = data.purchaseMode === 'BUY';
  const isBusiness = owner.kind === 'business';
  const offered = (type: string) =>
    data.canChange && data.options.some((o) => !o.isCurrent && o.changeType === type);
  const showPlans = () => plansRef.current?.scrollIntoView({ behavior: 'smooth' });
  const periods = [...new Set(data.options.map((o) => o.periodMonths))].sort((a, b) => a - b);
  const shownPeriod = cycle ?? current?.periodMonths ?? periods[0] ?? 1;
  const options = data.options.filter((o) => periods.length < 2 || o.periodMonths === shownPeriod);
  const due = pending?.status === 'AWAITING_PAYMENT' && pending.timing === 'RENEWAL';

  const open = (option: PlanOption) => {
    start.reset();
    setSelected(option);
    quote.mutate(option);
  };
  /** A first purchase, a renewal, or a plan taken during a free trial. */
  const buy = (option: PlanOption) => {
    const ends = current?.status === 'TRIAL' ? formatPlanDate(current.trialEndsAt) : null;
    const question = `Buy ${option.name} now? The paid plan starts immediately and your free trial (until ${ends}) ends.`;
    if (ends && !window.confirm(question)) return;
    checkout.mutate({ planId: option.id, billingCycle: option.billingCycle! });
  };
  const confirm = () => {
    if (selected) start.mutate(selected, { onSettled: () => setSelected(null) });
  };
  /** A scheduled change that has come due: pay for the plan that was chosen. */
  const payDue = (change: PlanChange) => {
    const option = data.options.find((o) => o.id === change.targetId);
    if (option) open(option);
  };
  const confirmCancel = (change: PlanChange) => {
    if (window.confirm(`Cancel the change to ${change.planName}?`)) cancel.mutate();
  };

  return (
    <div className="space-y-6">
      {start.data && <Alert variant={start.data.tone}>{start.data.message}</Alert>}
      {(start.isError || cancel.isError) && (
        <Alert variant="error">{extractAuthError(start.error ?? cancel.error).message}</Alert>
      )}
      {checkout.data && (
        <Alert
          variant={
            checkout.data.state === 'SUCCESS'
              ? 'success'
              : checkout.data.state === 'FAILED'
                ? 'error'
                : 'warning'
          }
        >
          {checkout.data.message}
        </Alert>
      )}
      {checkout.isError && <Alert variant="error">{extractAuthError(checkout.error).message}</Alert>}
      {data.blockedReason && <Alert variant="info">{data.blockedReason}</Alert>}
      {isBusiness && !data.canChange && !data.blockedReason && (
        <Alert variant="info">Only the business owner can buy or change the plan.</Alert>
      )}
      {isBusiness && !current && (
        <Alert variant="info">You have no subscription yet. Choose a plan below.</Alert>
      )}
      {current?.status === 'TRIAL' && (
        <Alert variant="info">
          Your free trial ends on {formatPlanDate(current.trialEndsAt)}. A plan bought now starts immediately
          and ends the trial.
        </Alert>
      )}

      {current && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Current subscription{current.category ? ` · ${current.category}` : ''}
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">{current.name}</p>
            </div>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                current.status === 'ACTIVE' || current.status === 'TRIAL'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800',
              )}
            >
              {SUBSCRIPTION_STATUS[current.status] ?? current.status}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 md:grid-cols-3">
            <Detail label="Price" value={formatPlanMoney(current.price)} />
            <Detail
              label="Billing cycle"
              value={current.periodMonths === 1 ? 'Monthly' : current.periodMonths === 12 ? 'Yearly' : `Every ${formatPeriod(current.periodMonths)}`}
            />
            <Detail label="Purchased on" value={formatPlanDate(current.purchasedAt)} />
            <Detail label="Started on" value={formatPlanDate(current.startedAt)} />
            <Detail
              label={current.status === 'EXPIRED' ? 'Expired on' : 'Next renewal'}
              value={formatPlanDate(current.periodEnd)}
            />
            {data.usage && (
              <Detail
                label="Usage"
                value={`Users ${data.usage.users} of ${data.usage.maxUsers ?? '∞'} · Customers ${data.usage.customers} of ${data.usage.maxClients ?? '∞'}`}
              />
            )}
          </dl>
          {current.features.length > 0 && <FeatureList features={current.features} />}
          <div className="flex flex-wrap items-center gap-2">
            {!buying && (
              <>
                <Button size="sm" disabled={!offered('UPGRADE') || pending?.status === 'PENDING'} onClick={showPlans}>
                  Upgrade Plan
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!offered('DOWNGRADE') || pending?.status === 'PENDING'}
                  onClick={showPlans}
                >
                  Downgrade Plan
                </Button>
              </>
            )}
            {owner.kind === 'customer' && (
              <Link
                href={`/dashboard/customer/subscriptions/${owner.purchaseId}`}
                className="text-sm font-semibold text-[#2563EB]"
              >
                Subscription details
              </Link>
            )}
          </div>
        </Card>
      )}

      {pending && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-200 bg-amber-50 p-5">
          <div>
            <p className="text-sm font-bold text-amber-900">
              {due
                ? `Pay to start ${pending.planName}`
                : pending.status === 'PENDING'
                  ? `Changing to ${pending.planName} on ${formatPlanDate(pending.effectiveDate)}`
                  : `Unpaid ${ACTION_LABELS[pending.changeType].toLowerCase()} to ${pending.planName}`}
            </p>
            <p className="text-xs text-amber-800">
              {pending.status === 'PENDING'
                ? 'Your current benefits stay until that date.'
                : 'Nothing changes until the payment is confirmed.'}
            </p>
          </div>
          <div className="flex gap-2">
            {due && data.canChange && (
              <Button size="sm" onClick={() => payDue(pending)}>
                Pay now
              </Button>
            )}
            {(owner.kind === 'customer' || data.canChange) && (
              <Button
                variant="outline"
                size="sm"
                isLoading={cancel.isPending}
                onClick={() => confirmCancel(pending)}
              >
                Cancel change
              </Button>
            )}
          </div>
        </Card>
      )}

      <div ref={plansRef}>
        <h3 className="text-base font-bold text-slate-900">
          {isBusiness ? 'All available plans' : 'Plans in this category'}
        </h3>
      </div>

      {periods.length > 1 && (
        <div className="flex gap-2" role="group" aria-label="Billing period">
          {periods.map((months) => (
            <Button
              key={months}
              size="sm"
              variant={months === shownPeriod ? 'primary' : 'outline'}
              onClick={() => setCycle(months)}
            >
              {months === 1 ? 'Monthly' : months === 12 ? 'Yearly' : formatPeriod(months)}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {options.map((option) => (
          <Card
            key={`${option.id}-${option.billingCycle}`}
            className={cn('flex flex-col gap-4 p-5', option.isCurrent && 'border-[#2563EB] ring-2 ring-[#2563EB]/20')}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">{option.name}</h3>
                {option.isCurrent && (
                  <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                    Current
                  </span>
                )}
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {formatPlanMoney(option.price)}
                <span className="text-sm font-normal text-slate-500"> / {formatPeriod(option.periodMonths)}</span>
              </p>
              {priceDifference(option, current) && (
                <p className="text-xs font-medium text-slate-500">{priceDifference(option, current)}</p>
              )}
              {option.description && <p className="mt-1 text-sm text-slate-600">{option.description}</p>}
            </div>
            <div className="flex-1">
              <FeatureList features={option.features} />
            </div>
            {buying && isBusiness && (
              <Button
                size="sm"
                disabled={!data.canChange || checkout.isPending}
                isLoading={checkout.isPending && checkout.variables?.planId === option.id}
                onClick={() => buy(option)}
              >
                {option.renewal ? 'Renew' : 'Buy'}
              </Button>
            )}
            {!buying && !option.isCurrent && option.changeType && (
              <Button
                size="sm"
                variant={option.changeType === 'UPGRADE' ? 'primary' : 'outline'}
                disabled={!data.canChange || pending?.status === 'PENDING' || start.isPending}
                onClick={() => open(option)}
              >
                {ACTION_LABELS[option.changeType]}
              </Button>
            )}
          </Card>
        ))}
      </div>

      {data.history.length > 0 && (
        <Card className="p-5">
          <h3 className="text-base font-bold text-slate-900">Subscription history</h3>
          <ul className="mt-3 divide-y divide-slate-100">
            {data.history.map((change) => (
              <li key={change.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span className="text-slate-900">
                  {ACTION_LABELS[change.changeType]} to {change.planName}
                </span>
                <span className="text-slate-500">
                  {STATUS_LABELS[change.status] ?? change.status} · {formatPlanDate(change.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {selected && (
        <ChangePlanDialog
          option={selected}
          overview={data}
          quote={quote.data}
          isLoading={quote.isPending}
          error={quote.error}
          isSubmitting={start.isPending}
          onConfirm={confirm}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

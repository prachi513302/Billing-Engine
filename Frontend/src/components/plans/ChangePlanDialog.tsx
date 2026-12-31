'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/components/business/offerings/Modal';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import type { PlanOption, PlanOverview, PlanQuote } from '@/types/plan-change.types';
import { ACTION_LABELS, formatPeriod, formatPlanDate, formatPlanMoney } from './plan-format';

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? 'text-base font-bold' : 'text-sm'}`}>
      <span className={strong ? 'text-slate-900' : 'text-slate-600'}>{label}</span>
      <span className="text-right tabular-nums text-slate-900">{value}</span>
    </div>
  );
}

/** Says which limits the business is already above on the chosen plan. */
function limitWarnings(option: PlanOption, usage: PlanOverview['usage']): string[] {
  if (!usage) return [];
  return [
    { used: usage.users, max: option.maxUsers, noun: 'users' },
    { used: usage.customers, max: option.maxClients, noun: 'customers' },
  ]
    .filter(({ used, max }) => typeof max === 'number' && used > max)
    .map(({ used, max, noun }) => `You have ${used} ${noun}; this plan allows ${max}.`);
}

export function ChangePlanDialog({
  option,
  overview,
  quote,
  isLoading,
  error,
  isSubmitting,
  onConfirm,
  onClose,
}: {
  option: PlanOption;
  overview: PlanOverview;
  quote: PlanQuote | undefined;
  isLoading: boolean;
  error: unknown;
  isSubmitting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const current = overview.current;
  const action = ACTION_LABELS[quote?.changeType ?? option.changeType ?? 'SWITCH'];
  const later = quote?.timing === 'RENEWAL';
  const confirmLabel = !quote
    ? 'Confirm'
    : later
      ? `Schedule ${action.toLowerCase()}`
      : quote.charge > 0
        ? `Pay ${formatPlanMoney(quote.charge)}`
        : `Confirm ${action.toLowerCase()}`;

  return (
    <Modal title={`${action} to ${option.name}`} busy={isSubmitting} onClose={onClose}>
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center py-8" role="status" aria-label="Calculating price">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
          </div>
        ) : error ? (
          <Alert variant="error">{extractAuthError(error).message}</Alert>
        ) : quote ? (
          <>
            <div className="space-y-2 rounded-xl bg-slate-50 p-4">
              <Row
                label="Current plan"
                value={`${current?.name ?? '—'} · ${formatPlanMoney(quote.currentPrice)}/${formatPeriod(current?.periodMonths ?? 1)}`}
              />
              <Row
                label="New plan"
                value={`${quote.planName} · ${formatPlanMoney(quote.newPrice)}/${formatPeriod(option.periodMonths)}`}
              />
              {!later && quote.credit > 0 && (
                <Row label="Unused value of current plan" value={formatPlanMoney(quote.credit)} />
              )}
              <Row label="Pay now" value={formatPlanMoney(quote.charge)} strong />
              <Row
                label={later ? 'Starts on' : 'Next renewal'}
                value={formatPlanDate(later ? quote.effectiveDate : quote.newPeriodEnd)}
              />
            </div>
            <p className="text-xs text-slate-600">
              {later
                ? `You keep your current plan until ${formatPlanDate(quote.effectiveDate)}. Then you pay ${formatPlanMoney(quote.newPrice)} to start ${quote.planName}. Nothing is charged automatically.`
                : quote.charge > 0
                  ? 'The new plan starts only after your payment is confirmed. This price is held for 30 minutes.'
                  : 'The new plan starts immediately, with no payment.'}
            </p>
            {limitWarnings(option, overview.usage).map((warning) => (
              <Alert key={warning} variant="warning">
                {warning} Nothing is removed, but you cannot add more.
              </Alert>
            ))}
          </>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" disabled={isSubmitting} onClick={onClose}>
            Keep current plan
          </Button>
          <Button size="sm" disabled={!quote} isLoading={isSubmitting} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, ExternalLink, Loader2, Repeat, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useCustomerSubscriptions } from '@/hooks/customer/useCustomerPortal';
import {
  formatCustomerDate,
  formatCustomerMoney,
  formatStatusLabel,
  getStatusBadgeClasses,
} from './customer-format';
import { CompanyPlanSections } from './CompanyPlanSections';

type FilterTab = 'ALL' | 'ACTIVE' | 'FREE_TRIAL' | 'EXPIRED';

const TABS: Array<{ value: FilterTab; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'FREE_TRIAL', label: 'Free Trials' },
  { value: 'EXPIRED', label: 'Expired / Inactive' },
];

export function CustomerSubscriptionsContent() {
  const [tab, setTab] = useState<FilterTab>('ALL');
  const query = useCustomerSubscriptions();
  const items = query.data ?? [];

  const filtered = useMemo(() => {
    switch (tab) {
      case 'ACTIVE':
        return items.filter((item) => item.status === 'ACTIVE');
      case 'FREE_TRIAL':
        return items.filter((item) => item.type === 'FREE_TRIAL');
      case 'EXPIRED':
        return items.filter((item) => item.status !== 'ACTIVE');
      default:
        return items;
    }
  }, [items, tab]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Subscriptions</h2>
        <p className="mt-1 text-sm text-slate-600">
          Manage your plans with each company, and see your purchases and free trials.
        </p>
      </div>

      <CompanyPlanSections />

      <h2 className="border-t border-slate-200 pt-6 text-lg font-bold text-slate-900">
        All purchases and trials
      </h2>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={cn(
              'rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors',
              tab === t.value
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {query.isError ? (
        <div className="space-y-3">
          <Alert variant="error">{extractAuthError(query.error).message}</Alert>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.isLoading ? (
        <div className="flex justify-center py-16" role="status" aria-label="Loading subscriptions">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" aria-hidden="true" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="px-6 py-14 text-center">
          <Repeat className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-900">No subscriptions found</p>
          <p className="mt-1 text-xs text-slate-500">
            {tab === 'ALL'
              ? 'Subscriptions, purchased plans, and free trials linked to your account will appear here.'
              : 'Nothing matches this filter right now.'}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <Card key={`${item.source}-${item.id}`} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        item.type === 'FREE_TRIAL'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-[#EFF6FF] text-[#2563EB]',
                      )}
                    >
                      {item.type === 'FREE_TRIAL' ? (
                        <Sparkles className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Repeat className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 truncate">{item.name}</h3>
                      <p className="text-xs text-slate-500 truncate">{item.businessName}</p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shrink-0',
                      getStatusBadgeClasses(item.status),
                    )}
                  >
                    {formatStatusLabel(item.status)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <p className="text-slate-500">Price</p>
                    <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                      {item.type === 'FREE_TRIAL'
                        ? 'Free Trial'
                        : formatCustomerMoney(item.amount, item.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Billing / Access</p>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {item.billingPeriod ? formatStatusLabel(item.billingPeriod) : formatStatusLabel(item.type)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Started</p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {formatCustomerDate(item.startedAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Valid Until</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-slate-800">
                      <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
                      {item.endsAt ? formatCustomerDate(item.endsAt) : 'Lifetime / Ongoing'}
                    </p>
                  </div>
                </div>
              </div>

              {item.pendingChange && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  {item.pendingChange.status === 'PENDING'
                    ? `Changing to ${item.pendingChange.planName} on ${formatCustomerDate(item.pendingChange.effectiveDate ?? '')}`
                    : `Payment needed to start ${item.pendingChange.planName}`}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500 truncate">
                  {item.reference ? `Ref: ${item.reference}` : formatStatusLabel(item.type)}
                </span>
                {item.businessSlug && (
                  <Link
                    href={`/store/${item.businessSlug}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:text-[#1D4ED8] shrink-0"
                  >
                    <span>Visit Storefront</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

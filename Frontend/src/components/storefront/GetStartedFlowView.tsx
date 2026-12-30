'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  LogOut,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { authService } from '@/features/auth/services/auth.service';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useStartFreeTrial, useStorefrontMyTrials } from '@/hooks/useStorefront';
import { storefrontApi } from '@/lib/storefront-api';
import type { PublicBusinessProfile } from '@/types/storefront.types';
import {
  formatAccessLabel,
  formatBillingInterval,
  formatBillingLabel,
  formatDisplayDate,
  formatMoney,
} from './format';

export function GetStartedFlowView({ business }: { business: PublicBusinessProfile }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const offeringId = searchParams.get('offering');

  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [authChecked, setAuthChecked] = useState(isAuthenticated);
  const [activatedTrialEnd, setActivatedTrialEnd] = useState<string | null>(null);

  const currentUrl = offeringId
    ? `/store/${business.slug}/get-started?${searchParams.toString()}`
    : `/store/${business.slug}/get-started`;

  useEffect(() => {
    if (isAuthenticated) {
      setAuthChecked(true);
      return;
    }
    let active = true;
    authService
      .refresh()
      .then((session) => {
        if (!active) return;
        if (session?.user && session?.accessToken) {
          setSession(session.user, session.accessToken);
        }
        setAuthChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setAuthChecked(true);
        router.replace(
          `/store/${business.slug}/login?next=${encodeURIComponent(currentUrl)}`,
        );
      });
    return () => {
      active = false;
    };
  }, [business.slug, currentUrl, isAuthenticated, router, setSession]);

  const isCustomer = authChecked && isAuthenticated && user?.accountType === 'CUSTOMER';

  const offeringQuery = useQuery({
    queryKey: ['storefront', business.slug, 'offering', offeringId],
    queryFn: () => storefrontApi.getOfferingDetail(business.slug, offeringId!),
    enabled: Boolean(offeringId && authChecked && isAuthenticated),
    retry: false,
  });

  const trialsQuery = useStorefrontMyTrials(business.slug, isCustomer);
  const startTrialMutation = useStartFreeTrial(business.slug);

  const handleSignOutAndSwitch = async () => {
    await authService.logout().catch(() => {});
    clearSession();
    router.replace(`/store/${business.slug}/login?next=${encodeURIComponent(currentUrl)}`);
  };

  if (!authChecked || (!isAuthenticated && authChecked)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 py-16">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" aria-hidden="true" />
        <p className="text-sm text-slate-600">Checking your customer session...</p>
      </div>
    );
  }

  // Strictly block non-customer roles from using the customer purchase/trial flow.
  if (user && user.accountType !== 'CUSTOMER') {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-card">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-navy-900">Customer Account Required</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            You are currently signed in as a <span className="font-semibold">{user.role}</span>{' '}
            account. Admin and business accounts are kept separate from customer purchases.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOutAndSwitch()}
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign Out &amp; Sign In as Customer</span>
          </button>
        </div>
      </div>
    );
  }

  // No specific offering selected: show customer's trials & quick links.
  if (!offeringId) {
    const trials = trialsQuery.data ?? [];
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-card sm:p-9">
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Welcome, {user?.fullName}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Your customer account with{' '}
            <span className="font-semibold text-navy-800">{business.name}</span>.
          </p>

          <div className="mt-8">
            <h2 className="text-base font-bold text-navy-900">Your Free Trials</h2>
            {trialsQuery.isLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                Loading your trials...
              </div>
            ) : trials.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-sm text-slate-600">
                You have not started any free trials with {business.name} yet.
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {trials.map((trial) => (
                  <div
                    key={trial.id}
                    className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-navy-900">{trial.offeringName}</p>
                      <p className="text-xs text-slate-600">
                        {trial.trialDays}-day trial · Started {formatDisplayDate(trial.startedAt)} · Ends{' '}
                        {formatDisplayDate(trial.endsAt)}
                      </p>
                    </div>
                    <span className="inline-flex w-fit items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      {trial.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={`/store/${business.slug}/services`}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-800 hover:bg-slate-50"
            >
              Browse Services
            </Link>
            <Link
              href={`/store/${business.slug}/pricing`}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              View Pricing Plans
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (offeringQuery.isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 py-16">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
        <p className="text-sm text-slate-600">Loading your selected offering...</p>
      </div>
    );
  }

  if (offeringQuery.isError || !offeringQuery.data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <h1 className="text-xl font-bold text-navy-900">Offering Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">
            The selected product, service, or plan is no longer available or does not belong to{' '}
            {business.name}.
          </p>
          <Link
            href={`/store/${business.slug}/pricing`}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            View Available Offerings
          </Link>
        </div>
      </div>
    );
  }

  const offering = offeringQuery.data.offering;
  const existingTrial = (trialsQuery.data ?? []).find((t) => t.offeringId === offering.id);
  const accessLabel = formatAccessLabel(offering);

  const handleStartTrial = async () => {
    try {
      const result = await startTrialMutation.mutateAsync(offering.id);
      setActivatedTrialEnd(result.trial.endsAt);
    } catch {
      // Error surfaced cleanly via mutation.error Alert below.
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <Link
        href={`/store/${business.slug}/pricing`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Pricing</span>
      </Link>

      <div className="rounded-3xl border border-slate-200/90 bg-white p-7 shadow-card sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
            {offering.type === 'FREE_TRIAL' ? (
              <>
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                14-Day Free Trial
              </>
            ) : offering.type === 'SUBSCRIPTION' ? (
              <>
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                Subscription Plan
              </>
            ) : (
              <>
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                One-Time Payment
              </>
            )}
          </span>
          <span className="text-xs font-medium text-slate-500">{business.name}</span>
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-navy-900">
          {offering.name}
        </h1>

        {offering.description && (
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{offering.description}</p>
        )}

        <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/80 p-5">
          {offering.type === 'FREE_TRIAL' ? (
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Trial Duration
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-lg font-bold text-navy-900">
                  <Clock className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  {offering.trialDurationDays ?? 14} Days Free
                </p>
              </div>
              <p className="text-2xl font-bold text-emerald-700">₹0</p>
            </div>
          ) : (
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {offering.type === 'SUBSCRIPTION' ? formatBillingLabel(offering) : 'One-Time Fee'}
                </p>
                {accessLabel && (
                  <p className="mt-1 text-sm font-medium text-navy-700">{accessLabel}</p>
                )}
              </div>
              {offering.price !== null && (
                <p className="text-3xl font-bold text-navy-900">
                  {formatMoney(offering.price, offering.currency)}
                  {offering.type === 'SUBSCRIPTION' && (
                    <span className="ml-1 text-sm font-medium text-slate-500">
                      {formatBillingInterval(offering)}
                    </span>
                  )}
                </p>
              )}
            </div>
          )}
        </div>

        {offering.features.length > 0 && (
          <ul className="mt-6 space-y-2.5 text-sm text-navy-700">
            {offering.features.map((feature, idx) => (
              <li key={`${offering.id}-gs-${idx}`} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-7 border-t border-slate-100 pt-6">
          {offering.type === 'FREE_TRIAL' ? (
            activatedTrialEnd || existingTrial ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
                <h2 className="mt-3 text-lg font-bold text-navy-900">
                  {activatedTrialEnd
                    ? 'Your 14-day free trial is active!'
                    : existingTrial?.status === 'ACTIVE'
                      ? 'Your free trial is already active'
                      : 'Free trial already used'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  {activatedTrialEnd ? (
                    <>
                      Enjoy access until{' '}
                      <span className="font-semibold text-navy-900">
                        {formatDisplayDate(activatedTrialEnd)}
                      </span>
                      . A confirmation email has been sent to{' '}
                      <span className="font-semibold text-navy-900">{user?.email}</span>.
                    </>
                  ) : existingTrial ? (
                    <>
                      Status: <span className="font-semibold">{existingTrial.status}</span> · Ends{' '}
                      <span className="font-semibold text-navy-900">
                        {formatDisplayDate(existingTrial.endsAt)}
                      </span>
                      .
                    </>
                  ) : null}
                </p>
                <Link
                  href={`/store/${business.slug}`}
                  className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  Return to {business.name}
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {startTrialMutation.isError && (
                  <Alert variant="error">
                    {extractAuthError(startTrialMutation.error).message}
                  </Alert>
                )}
                <button
                  type="button"
                  onClick={() => void handleStartTrial()}
                  disabled={startTrialMutation.isPending}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(37,99,235,0.6)] transition-colors hover:bg-brand-700 disabled:opacity-60"
                >
                  {startTrialMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Activating Trial...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Activate 14-Day Free Trial</span>
                    </>
                  )}
                </button>
                <p className="text-center text-xs text-slate-500">
                  Signed in as <span className="font-medium text-navy-700">{user?.email}</span>. No
                  payment card is required for the free trial.
                </p>
              </div>
            )
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-5 text-sm text-navy-800">
                <p className="font-semibold text-navy-900">Selection Saved — Checkout Coming Next</p>
                <p className="mt-1.5 leading-relaxed text-slate-600">
                  Your account ({user?.email}) and selected{' '}
                  {offering.type === 'SUBSCRIPTION' ? 'subscription plan' : 'one-time offering'} are
                  ready. Online payment verification and invoice generation will be enabled once the
                  payment gateway phase is connected.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href={`/store/${business.slug}/contact`}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  Contact {business.name}
                </Link>
                <Link
                  href={`/store/${business.slug}/pricing`}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-navy-800 hover:bg-slate-50"
                >
                  Compare Other Plans
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import { Loader2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { extractAuthError } from '@/features/auth/utils/auth.utils';
import { useCheckoutAvailability, useMyPurchases, usePurchaseCheckout } from '@/hooks/useCheckout';
import type { Purchase } from '@/types/checkout.types';
import type { PublicOffering } from '@/types/storefront.types';
import { formatBillingLabel, formatDisplayDate, formatMoney } from './format';

const hasAccess = (p: Purchase) =>
  p.paymentStatus === 'SUCCESS' &&
  (p.billingPeriod === 'LIFETIME' ||
    (p.accessEndsAt !== null && new Date(p.accessEndsAt).getTime() > Date.now()));

/** Pay button for a paid storefront offering. Disabled unless Route is ready. */
export function PurchasePanel({ slug, offering }: { slug: string; offering: PublicOffering }) {
  const availability = useCheckoutAvailability(slug);
  const purchases = useMyPurchases(slug, true);
  const checkout = usePurchaseCheckout(slug);
  const owned = purchases.data?.find((p) => p.offeringId === offering.id && hasAccess(p));
  const unavailable = availability.isError || availability.data?.available === false;

  if (owned) {
    return (
      <Alert variant="success" title="Purchased">
        You paid {formatMoney(owned.amount, owned.currency)}
        {owned.accessEndsAt ? `. Access until ${formatDisplayDate(owned.accessEndsAt)}.` : '.'}
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      {checkout.isError && <Alert variant="error">{extractAuthError(checkout.error).message}</Alert>}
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
      {unavailable && (
        <Alert variant="info">
          {availability.data?.message ?? 'Online payment is not available right now.'}
        </Alert>
      )}
      <button
        type="button"
        disabled={unavailable || availability.isLoading || checkout.isPending}
        onClick={() => checkout.mutate(offering.id)}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {checkout.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        <span>
          Pay {offering.price !== null ? formatMoney(offering.price, offering.currency) : ''}
        </span>
      </button>
      <p className="text-center text-xs text-slate-500">
        {offering.type === 'SUBSCRIPTION'
          ? `${formatBillingLabel(offering)} · one payment per period, no auto-debit`
          : 'One-time payment'}
      </p>
    </div>
  );
}

export function PurchaseHistory({ slug }: { slug: string }) {
  const purchases = useMyPurchases(slug, true);
  const paid = purchases.data?.filter((p) => p.paymentStatus === 'SUCCESS') ?? [];
  if (paid.length === 0) return null;

  return (
    <div className="mt-8">
      <h2 className="text-base font-bold text-navy-900">Your Purchases</h2>
      <div className="mt-3 space-y-3">
        {paid.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="font-semibold text-navy-900">{p.offeringName}</p>
            <p className="text-xs text-slate-600">
              {formatMoney(p.amount, p.currency)}
              {p.paidAt ? ` · Paid ${formatDisplayDate(p.paidAt)}` : ''}
              {p.accessEndsAt ? ` · Access until ${formatDisplayDate(p.accessEndsAt)}` : ''}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
